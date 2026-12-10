from __future__ import annotations

import logging

from fastapi import APIRouter, HTTPException, status

from app.agents.compliance import run_compliance_agent
from app.core.config import get_settings
from app.core.tracing import langsmith_trace_context
from app.schemas.compliance import ComplianceEvaluationRequest, ComplianceEvaluationResponse
from app.services.rag.embeddings import EmbeddingProviderError
from app.services.rag.repository import RetrievalDatabaseError

logger = logging.getLogger(__name__)
router = APIRouter(prefix="/api/agents/compliance", tags=["compliance-agent"])


@router.post(
    "/evaluate",
    response_model=ComplianceEvaluationResponse,
)
async def evaluate_compliance(request: ComplianceEvaluationRequest) -> ComplianceEvaluationResponse:
    """Evaluate supplied vendor facts against explicit rules and optional RAG evidence."""
    try:
        settings = get_settings()
        with langsmith_trace_context(settings, "agent", "compliance"):
            return await run_compliance_agent(request, settings)
    except EmbeddingProviderError as exc:
        raise HTTPException(status_code=status.HTTP_502_BAD_GATEWAY, detail=str(exc)) from exc
    except RetrievalDatabaseError as exc:
        raise HTTPException(status_code=status.HTTP_503_SERVICE_UNAVAILABLE, detail=str(exc)) from exc
    except Exception as exc:
        logger.exception("Compliance Agent evaluation failed")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Compliance evaluation failed",
        ) from exc
