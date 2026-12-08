from __future__ import annotations

import logging

from fastapi import APIRouter, Depends, HTTPException, status

from app.agents.procurement import run_procurement_coordinator
from app.api.auth import require_rag_access
from app.core.config import get_settings
from app.schemas.procurement import ProcurementEvaluationRequest, ProcurementEvaluationResponse
from app.services.rag.embeddings import EmbeddingProviderError
from app.services.rag.repository import RetrievalDatabaseError
from app.tools.orchestrator import RequestUnderstandingError

logger = logging.getLogger(__name__)
router = APIRouter(prefix="/api/agents/procurement", tags=["procurement-coordinator"])


@router.post(
    "/evaluate",
    response_model=ProcurementEvaluationResponse,
    dependencies=[Depends(require_rag_access)],
)
async def evaluate_procurement(
    request: ProcurementEvaluationRequest,
) -> ProcurementEvaluationResponse:
    """Run specialist agents and prepare a provisional human-review recommendation."""
    try:
        return await run_procurement_coordinator(request, get_settings())
    except RequestUnderstandingError as exc:
        raise HTTPException(status_code=status.HTTP_503_SERVICE_UNAVAILABLE, detail=str(exc)) from exc
    except EmbeddingProviderError as exc:
        raise HTTPException(status_code=status.HTTP_502_BAD_GATEWAY, detail=str(exc)) from exc
    except RetrievalDatabaseError as exc:
        raise HTTPException(status_code=status.HTTP_503_SERVICE_UNAVAILABLE, detail=str(exc)) from exc
    except ValueError as exc:
        raise HTTPException(status_code=status.HTTP_422_UNPROCESSABLE_ENTITY, detail=str(exc)) from exc
    except Exception as exc:
        logger.exception("Procurement Coordinator evaluation failed")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Procurement evaluation failed",
        ) from exc
