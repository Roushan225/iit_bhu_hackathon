from __future__ import annotations

import logging

from fastapi import APIRouter, Depends, HTTPException, status

from app.api.auth import require_model_quota
from app.agents.compliance import run_compliance_agent
from app.core.config import get_settings
from app.core.tracing import current_correlation_id, langsmith_trace_context, safe_error_category
from app.guardrails.runtime import GuardrailInputError
from app.schemas.compliance import ComplianceEvaluationRequest, ComplianceEvaluationResponse
from app.services.rag.embeddings import EmbeddingProviderError
from app.services.rag.repository import RetrievalDatabaseError

logger = logging.getLogger(__name__)
router = APIRouter(prefix="/api/agents/compliance", tags=["compliance-agent"])


@router.post(
    "/evaluate",
    dependencies=[Depends(require_model_quota)],
    response_model=ComplianceEvaluationResponse,
)
async def evaluate_compliance(request: ComplianceEvaluationRequest) -> ComplianceEvaluationResponse:
    """Evaluate supplied vendor facts against explicit rules and optional RAG evidence."""
    try:
        settings = get_settings()
        with langsmith_trace_context(settings, "agent", "compliance"):
            return await run_compliance_agent(request, settings)
    except GuardrailInputError as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from None
    except EmbeddingProviderError as exc:
        raise HTTPException(status_code=status.HTTP_502_BAD_GATEWAY, detail=str(exc)) from exc
    except RetrievalDatabaseError as exc:
        raise HTTPException(status_code=status.HTTP_503_SERVICE_UNAVAILABLE, detail=str(exc)) from exc
    except Exception as exc:
        logger.error(
            "Compliance Agent evaluation failed; correlation_id=%s error_category=%s",
            current_correlation_id() or "",
            safe_error_category(exc),
        )
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Compliance evaluation failed",
        ) from exc
