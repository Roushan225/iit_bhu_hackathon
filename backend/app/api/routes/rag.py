from __future__ import annotations

import asyncio
import importlib.util
import logging
import shutil

from fastapi import APIRouter, Depends, File, HTTPException, Response, UploadFile, status

from app.api.auth import require_model_quota, require_rag_access
from app.core.config import Settings, get_settings
from app.guardrails.runtime import GuardrailInputError, screen_model_text
from app.schemas.rag import (
    DependencyHealth,
    GenerationRequest,
    GenerationResponse,
    IngestResponse,
    RagHealthResponse,
    RetrievalRequest,
    RetrievalResponse,
)
from app.services.rag.documents import DocumentDependencyError, DocumentExtractionError
from app.services.rag.embeddings import EmbeddingProviderError, generate_embeddings_async
from app.services.rag.generation import GenerationProviderError, generate_answer
from app.services.rag.ingestion import UploadValidationError, ingest_upload
from app.services.rag.repository import (
    IngestionDatabaseError,
    RetrievalDatabaseError,
    inspect_ingestion_database,
)
from app.services.rag.retrieval import retrieve_chunks

logger = logging.getLogger(__name__)
router = APIRouter(prefix="/api/rag", tags=["rag-ingestion"])


@router.post(
    "/ingest",
    dependencies=[Depends(require_rag_access), Depends(require_model_quota)],
    response_model=IngestResponse,
    status_code=status.HTTP_201_CREATED,
    responses={
        status.HTTP_200_OK: {
            "model": IngestResponse,
            "description": "The document content was already ingested",
        }
    },
)
async def ingest_document(response: Response, file: UploadFile = File(...)) -> IngestResponse:
    try:
        settings = get_settings()
        data = await file.read(settings.rag_max_upload_bytes + 1)
        result = await ingest_upload(file.filename, data, settings)
        response.status_code = (
            status.HTTP_200_OK if result["status"] == "already_ingested" else status.HTTP_201_CREATED
        )
        return IngestResponse(**result)
    except UploadValidationError as exc:
        message = str(exc)
        code = status.HTTP_413_REQUEST_ENTITY_TOO_LARGE if "size limit" in message else status.HTTP_400_BAD_REQUEST
        raise HTTPException(status_code=code, detail=message) from exc
    except DocumentExtractionError as exc:
        raise HTTPException(status_code=status.HTTP_422_UNPROCESSABLE_ENTITY, detail=str(exc)) from exc
    except DocumentDependencyError as exc:
        raise HTTPException(status_code=status.HTTP_503_SERVICE_UNAVAILABLE, detail=str(exc)) from exc
    except EmbeddingProviderError as exc:
        raise HTTPException(status_code=status.HTTP_502_BAD_GATEWAY, detail=str(exc)) from exc
    except IngestionDatabaseError as exc:
        logger.warning("RAG ingestion database operation failed")
        raise HTTPException(status_code=status.HTTP_503_SERVICE_UNAVAILABLE, detail=str(exc)) from exc
    except Exception as exc:
        logger.warning("RAG ingestion failed due to an unexpected internal error")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Document ingestion failed",
        ) from exc
    finally:
        await file.close()


@router.get(
    "/health",
    response_model=RagHealthResponse,
    dependencies=[Depends(require_rag_access), Depends(require_model_quota)],
)
async def rag_health() -> RagHealthResponse:
    settings = get_settings()
    upload_available = all(
        importlib.util.find_spec(module) is not None
        for module in ("multipart", "pypdf", "pymupdf", "docx")
    ) and shutil.which("tesseract") is not None
    embedding_configured = bool(settings.gemini_api_key and settings.gemini_api_key.get_secret_value())
    database_configured = bool(settings.database_url)

    database_result, embedding_available = await asyncio.gather(
        asyncio.to_thread(inspect_ingestion_database, database_configured),
        _check_embedding(settings) if embedding_configured else asyncio.sleep(0, result=False),
    )
    ready = (
        upload_available
        and embedding_configured
        and embedding_available
        and database_result["available"]
        and database_result["vector_extension_available"]
        and database_result["schema_ready"]
    )
    return RagHealthResponse(
        status="ready" if ready else "degraded",
        upload_dependencies=DependencyHealth(configured=upload_available, available=upload_available),
        embedding_provider=DependencyHealth(configured=embedding_configured, available=embedding_available),
        vector_database=DependencyHealth(
            configured=database_result["configured"],
            available=database_result["available"],
        ),
        vector_extension_available=database_result["vector_extension_available"],
        schema_ready=database_result["schema_ready"],
    )


@router.post(
    "/retrieve",
    response_model=RetrievalResponse,
    dependencies=[Depends(require_rag_access), Depends(require_model_quota)],
)
async def retrieve_documents(request: RetrievalRequest) -> RetrievalResponse:
    """Find relevant stored chunks; this endpoint does not generate answers."""
    settings = get_settings()
    try:
        question = screen_model_text(request.question)
        result = await retrieve_chunks(question, top_k=request.top_k, settings=settings)
        return RetrievalResponse(
            question=question,
            top_k=request.top_k,
            results=result["results"],
            timings=result["timings"],
        )
    except EmbeddingProviderError as exc:
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail="The query embedding service is unavailable",
        ) from exc
    except GuardrailInputError as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from None
    except RetrievalDatabaseError as exc:
        logger.warning("RAG retrieval database operation failed")
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="The retrieval database is unavailable",
        ) from exc
    except Exception as exc:
        logger.warning("RAG retrieval failed due to an unexpected internal error")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Document retrieval failed",
        ) from exc


@router.post(
    "/generate",
    response_model=GenerationResponse,
    dependencies=[Depends(require_rag_access), Depends(require_model_quota)],
)
async def generate_rag_answer(request: GenerationRequest) -> GenerationResponse:
    """Generate a grounded answer from retrieved context, without tools or actions."""
    settings = get_settings()
    try:
        question = screen_model_text(request.question)
        result = await generate_answer(question, top_k=request.top_k, settings=settings)
        return GenerationResponse(question=question, **result)
    except (EmbeddingProviderError, GenerationProviderError) as exc:
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail="The Gemini service is unavailable",
        ) from exc
    except GuardrailInputError as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from None
    except RetrievalDatabaseError as exc:
        logger.warning("RAG generation retrieval database operation failed")
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="The retrieval database is unavailable",
        ) from exc
    except Exception as exc:
        logger.warning("RAG answer generation failed due to an unexpected internal error")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Answer generation failed",
        ) from exc


async def _check_embedding(settings: Settings) -> bool:
    try:
        await generate_embeddings_async(["ProcurePilot ingestion health check"], settings)
        return True
    except EmbeddingProviderError:
        return False
