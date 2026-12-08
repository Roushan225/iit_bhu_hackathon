from __future__ import annotations

import logging

from fastapi import APIRouter, HTTPException, status

from app.agents.procurement import run_procurement_coordinator
from app.core.config import get_settings
from app.schemas.procurement import ProcurementEvaluationRequest, ProcurementEvaluationResponse
from app.services.rag.embeddings import EmbeddingProviderError
from app.services.rag.repository import RetrievalDatabaseError
from app.schemas.application import WorkflowApprovalInput
from app.services.procurement_app import (
    build_request_from_database,
    ensure_pending_approval,
    list_saved_workflows,
    persist_workflow,
)
from app.tools.orchestrator import RequestUnderstandingError

logger = logging.getLogger(__name__)
router = APIRouter(prefix="/api/agents/procurement", tags=["procurement-coordinator"])


@router.post(
    "/evaluate",
    response_model=ProcurementEvaluationResponse,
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


@router.post("/requests/{request_id}/evaluate", response_model=ProcurementEvaluationResponse)
async def evaluate_saved_procurement_request(
    request_id: str,
    decision: WorkflowApprovalInput = WorkflowApprovalInput(),
) -> ProcurementEvaluationResponse:
    """Load live app records, run the agents, and save the workflow result to Postgres."""
    if decision.human_approval:
        ensure_pending_approval(request_id)
    agent_request, _ = build_request_from_database(request_id, decision)
    try:
        response = await run_procurement_coordinator(agent_request, get_settings())
        return persist_workflow(agent_request, response)
    except EmbeddingProviderError as exc:
        raise HTTPException(status_code=status.HTTP_502_BAD_GATEWAY, detail=str(exc)) from exc
    except RetrievalDatabaseError as exc:
        raise HTTPException(status_code=status.HTTP_503_SERVICE_UNAVAILABLE, detail=str(exc)) from exc
    except ValueError as exc:
        raise HTTPException(status_code=status.HTTP_422_UNPROCESSABLE_ENTITY, detail=str(exc)) from exc
    except HTTPException:
        raise
    except Exception as exc:
        logger.exception("Saved procurement request evaluation failed")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Procurement evaluation failed",
        ) from exc


@router.get("/workflows")
def get_procurement_workflows(request_id: str | None = None) -> list[dict]:
    return list_saved_workflows(request_id)
