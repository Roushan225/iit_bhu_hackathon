from __future__ import annotations

import logging

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.exc import SQLAlchemyError

from app.api.auth import require_model_quota, require_reviewer_authorization
from app.agents.procurement import run_procurement_coordinator
from app.core.config import get_settings
from app.core.tracing import current_correlation_id, langsmith_trace_context, safe_error_category
from app.db.session import get_engine
from app.guardrails.runtime import GuardrailInputError
from app.schemas.application import WorkflowApprovalInput
from app.schemas.procurement import ProcurementEvaluationRequest, ProcurementEvaluationResponse
from app.schemas.sourcing import ResumeInput
from app.services.procurement_app import (
    evaluate_saved,
    list_saved_workflows,
    resume_saved_workflow,
)
from app.services.rag.embeddings import EmbeddingProviderError
from app.services.rag.repository import RetrievalDatabaseError
from app.tools.orchestrator import RequestUnderstandingError

logger = logging.getLogger(__name__)
router = APIRouter(prefix="/api/agents/procurement", tags=["procurement-coordinator"])


@router.post(
    "/evaluate",
    dependencies=[Depends(require_model_quota)],
    response_model=ProcurementEvaluationResponse,
)
async def evaluate_procurement(
    request: ProcurementEvaluationRequest,
) -> ProcurementEvaluationResponse:
    """Run specialist agents and prepare a provisional human-review recommendation."""
    if request.human_approval is not None:
        require_reviewer_authorization()
    try:
        settings = get_settings()
        with langsmith_trace_context(settings, "agent", "procurement"):
            return await run_procurement_coordinator(request, settings)
    except RequestUnderstandingError as exc:
        raise HTTPException(status_code=status.HTTP_503_SERVICE_UNAVAILABLE, detail=str(exc)) from exc
    except EmbeddingProviderError as exc:
        raise HTTPException(status_code=status.HTTP_502_BAD_GATEWAY, detail=str(exc)) from exc
    except RetrievalDatabaseError as exc:
        raise HTTPException(status_code=status.HTTP_503_SERVICE_UNAVAILABLE, detail=str(exc)) from exc
    except GuardrailInputError as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from None
    except ValueError:
        raise HTTPException(status_code=422, detail="Invalid procurement input") from None
    except Exception as exc:
        logger.error(
            "Procurement Coordinator evaluation failed; correlation_id=%s error_category=%s",
            current_correlation_id() or "",
            safe_error_category(exc),
        )
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Procurement evaluation failed",
        ) from exc


@router.post("/requests/{request_id}/evaluate", response_model=ProcurementEvaluationResponse,
             dependencies=[Depends(require_model_quota)])
def evaluate_saved_procurement_request(
    request_id: str,
    decision: WorkflowApprovalInput = WorkflowApprovalInput(),
) -> ProcurementEvaluationResponse:
    """Discover offers, run specialists, and save/resume the workflow result in Postgres."""
    if decision.human_approval is not None:
        require_reviewer_authorization()
    try:
        with langsmith_trace_context(get_settings(), "agent", "procurement", "saved-workflow"):
            with get_engine().begin() as connection:
                return evaluate_saved(connection, request_id, decision)
    except EmbeddingProviderError as exc:
        raise HTTPException(status_code=status.HTTP_502_BAD_GATEWAY, detail=str(exc)) from exc
    except RetrievalDatabaseError as exc:
        raise HTTPException(status_code=status.HTTP_503_SERVICE_UNAVAILABLE, detail=str(exc)) from exc
    except GuardrailInputError as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from None
    except ValueError:
        raise HTTPException(status_code=422, detail="Invalid procurement input") from None
    except HTTPException:
        raise
    except (SQLAlchemyError, RuntimeError) as exc:
        logger.error(
            "Saved procurement evaluation failed; correlation_id=%s error_category=%s",
            current_correlation_id() or "",
            safe_error_category(exc),
        )
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Could not load or save procurement workflow in Postgres",
        ) from exc
    except Exception as exc:
        logger.error(
            "Saved procurement evaluation failed; correlation_id=%s error_category=%s",
            current_correlation_id() or "",
            safe_error_category(exc),
        )
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Procurement evaluation failed",
        ) from exc


@router.post("/requests/{request_id}/resume", response_model=ProcurementEvaluationResponse,
             dependencies=[Depends(require_model_quota)])
def resume_saved_procurement_request(
    request_id: str,
    payload: ResumeInput,
) -> ProcurementEvaluationResponse:
    """Persist inline missing data (stock or supplier offer confirmation) and auto-resume."""
    try:
        with langsmith_trace_context(get_settings(), "agent", "procurement", "resume"):
            with get_engine().begin() as connection:
                return resume_saved_workflow(connection, request_id, payload)
    except EmbeddingProviderError as exc:
        raise HTTPException(status_code=status.HTTP_502_BAD_GATEWAY, detail=str(exc)) from exc
    except RetrievalDatabaseError as exc:
        raise HTTPException(status_code=status.HTTP_503_SERVICE_UNAVAILABLE, detail=str(exc)) from exc
    except GuardrailInputError as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from None
    except ValueError:
        raise HTTPException(status_code=422, detail="Invalid procurement input") from None
    except HTTPException:
        raise
    except (SQLAlchemyError, RuntimeError) as exc:
        logger.error(
            "Procurement workflow resume failed; correlation_id=%s error_category=%s",
            current_correlation_id() or "",
            safe_error_category(exc),
        )
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Could not save inline confirmation or resume workflow",
        ) from exc
    except Exception as exc:
        logger.error(
            "Procurement workflow resume failed; correlation_id=%s error_category=%s",
            current_correlation_id() or "",
            safe_error_category(exc),
        )
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Could not resume procurement evaluation",
        ) from exc


@router.get("/workflows")
def get_procurement_workflows(request_id: str | None = None) -> list[dict]:
    return list_saved_workflows(request_id)
