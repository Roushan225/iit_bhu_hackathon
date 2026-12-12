from __future__ import annotations

import asyncio
import json
import logging
from typing import Any, Callable

from fastapi import APIRouter, Depends, HTTPException, status
from fastapi.responses import StreamingResponse
from sqlalchemy.exc import SQLAlchemyError

from app.api.auth import (
    require_authenticated_reviewer,
    require_model_quota,
    require_reviewer_authorization,
)
from app.agents.procurement import run_procurement_coordinator
from app.core.config import get_settings
from app.core.tracing import current_correlation_id, langsmith_trace_context, safe_error_category
from app.db.session import get_engine
from app.guardrails.runtime import GuardrailInputError
from app.schemas.application import (
    IntakeChatRequest,
    IntakeChatResponse,
    ReviewerDecisionInput,
    WorkflowApprovalInput,
)
from app.schemas.auth import ReviewerUser
from app.schemas.procurement import ProcurementEvaluationRequest, ProcurementEvaluationResponse
from app.schemas.sourcing import ResumeInput
from app.services.intake_chat import run_intake_chat
from app.services.procurement_app import (
    evaluate_saved,
    list_saved_workflows,
    resume_saved_workflow,
    review_saved_workflow,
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


@router.post("/requests/{request_id}/resume-stream", dependencies=[Depends(require_model_quota)])
async def stream_resume_procurement_request(
    request_id: str,
    payload: ResumeInput,
) -> StreamingResponse:
    """Stream real-time inline resume & evaluation progress over SSE."""
    def _run(on_event: Callable[[dict[str, Any]], None]):
        with langsmith_trace_context(get_settings(), "agent", "procurement", "resume"):
            with get_engine().begin() as connection:
                return resume_saved_workflow(connection, request_id, payload, on_event=on_event)

    return _stream_workflow(_run)


@router.post("/requests/{request_id}/review", response_model=ProcurementEvaluationResponse,
             dependencies=[Depends(require_model_quota)])
def review_saved_procurement_request(
    request_id: str,
    decision: ReviewerDecisionInput,
    reviewer: ReviewerUser = Depends(require_authenticated_reviewer),
) -> ProcurementEvaluationResponse:
    """Record an authenticated reviewer approval or rejection transactionally and issue mock PO."""
    try:
        with langsmith_trace_context(get_settings(), "agent", "procurement", "authenticated-review"):
            with get_engine().begin() as connection:
                return review_saved_workflow(connection, request_id, decision, reviewer)
    except HTTPException:
        raise
    except GuardrailInputError as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from None
    except ValueError:
        raise HTTPException(status_code=422, detail="Invalid review decision") from None
    except (SQLAlchemyError, RuntimeError) as exc:
        logger.error(
            "Authenticated procurement review failed; correlation_id=%s error_category=%s",
            current_correlation_id() or "",
            safe_error_category(exc),
        )
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Could not save authenticated procurement review",
        ) from exc


@router.post("/requests/{request_id}/evaluate-stream", dependencies=[Depends(require_model_quota)])
async def stream_evaluate_procurement_request(
    request_id: str,
    decision: WorkflowApprovalInput = WorkflowApprovalInput(),
) -> StreamingResponse:
    """Stream real-time procurement evaluation progress over SSE."""
    if decision.human_approval is not None:
        require_reviewer_authorization()
    def _run(on_event: Callable[[dict[str, Any]], None]):
        with langsmith_trace_context(get_settings(), "agent", "procurement", "saved-workflow"):
            with get_engine().begin() as connection:
                return evaluate_saved(connection, request_id, decision, on_event=on_event)

    return _stream_workflow(_run)


@router.post("/requests/{request_id}/review", response_model=ProcurementEvaluationResponse,
             dependencies=[Depends(require_model_quota)])
def review_saved_procurement_request(
    request_id: str,
    decision: ReviewerDecisionInput,
    reviewer: ReviewerUser = Depends(require_authenticated_reviewer),
) -> ProcurementEvaluationResponse:
    """Record an authenticated reviewer approval or rejection transactionally and issue mock PO."""
    try:
        with langsmith_trace_context(get_settings(), "agent", "procurement", "authenticated-review"):
            with get_engine().begin() as connection:
                return review_saved_workflow(connection, request_id, decision, reviewer)
    except HTTPException:
        raise
    except GuardrailInputError as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from None
    except ValueError:
        raise HTTPException(status_code=422, detail="Invalid review decision") from None
    except (SQLAlchemyError, RuntimeError) as exc:
        logger.error(
            "Authenticated procurement review failed; correlation_id=%s error_category=%s",
            current_correlation_id() or "",
            safe_error_category(exc),
        )
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Could not save authenticated procurement review",
        ) from exc


def _stream_workflow(
    runner: Callable[[Callable[[dict[str, Any]], None]], ProcurementEvaluationResponse],
) -> StreamingResponse:
    async def event_generator():
        loop = asyncio.get_running_loop()
        queue: asyncio.Queue[dict[str, Any] | None] = asyncio.Queue()

        def on_event(event: dict[str, Any]) -> None:
            loop.call_soon_threadsafe(queue.put_nowait, event)

        def worker() -> None:
            try:
                result = runner(on_event)
                loop.call_soon_threadsafe(
                    queue.put_nowait,
                    {"type": "complete", "response": result.model_dump(mode="json")},
                )
            except HTTPException as exc:
                loop.call_soon_threadsafe(
                    queue.put_nowait, {"type": "error", "detail": str(exc.detail)}
                )
            except (GuardrailInputError, ValueError):
                loop.call_soon_threadsafe(queue.put_nowait, {"type": "error", "detail": "Invalid procurement input"})
            except (EmbeddingProviderError, RetrievalDatabaseError, SQLAlchemyError, RuntimeError) as exc:
                logger.error(
                    "Streamed procurement workflow dependency failed; correlation_id=%s error_category=%s",
                    current_correlation_id() or "",
                    safe_error_category(exc),
                )
                loop.call_soon_threadsafe(
                    queue.put_nowait,
                    {"type": "error", "detail": "Procurement workflow dependency unavailable"},
                )
            except Exception as exc:
                logger.error(
                    "Streamed procurement workflow failed; correlation_id=%s error_category=%s",
                    current_correlation_id() or "",
                    safe_error_category(exc),
                )
                loop.call_soon_threadsafe(
                    queue.put_nowait, {"type": "error", "detail": "Procurement evaluation failed"}
                )
            finally:
                loop.call_soon_threadsafe(queue.put_nowait, None)

        task = asyncio.create_task(asyncio.to_thread(worker))
        try:
            while True:
                item = await queue.get()
                if item is None:
                    break
                yield f"data: {json.dumps(item, default=str)}\n\n"
        finally:
            await task

    return StreamingResponse(
        event_generator(),
        media_type="text/event-stream",
        headers={
            "Cache-Control": "no-cache",
            "Connection": "keep-alive",
            "X-Accel-Buffering": "no",
        },
    )


@router.post("/intake-chat", response_model=IntakeChatResponse,
             dependencies=[Depends(require_model_quota)])
def procurement_intake_chat(payload: IntakeChatRequest) -> IntakeChatResponse:
    """Help a user draft a purchase request using live inventory & supplier catalogue context."""
    try:
        with get_engine().connect() as connection:
            return run_intake_chat(connection, payload, get_settings())
    except HTTPException:
        raise
    except (GuardrailInputError, ValueError):
        raise HTTPException(status_code=422, detail="Invalid procurement input") from None
    except (SQLAlchemyError, RuntimeError) as exc:
        logger.error(
            "Database failure during procurement intake chat; correlation_id=%s error_category=%s",
            current_correlation_id() or "",
            safe_error_category(exc),
        )
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Could not inspect inventory and vendor catalogue in Postgres",
        ) from exc
    except Exception as exc:
        logger.error(
            "Procurement intake chat failed; correlation_id=%s error_category=%s",
            current_correlation_id() or "",
            safe_error_category(exc),
        )
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Intake assistant failed",
        ) from exc


@router.post("/intake-chat-stream", dependencies=[Depends(require_model_quota)])
async def stream_procurement_intake_chat(payload: IntakeChatRequest) -> StreamingResponse:
    """Stream DB lookup status, live context, and assistant reply deltas over SSE."""
    async def event_generator():
        loop = asyncio.get_running_loop()
        queue: asyncio.Queue[dict[str, Any] | None] = asyncio.Queue()

        def on_event(event: dict[str, Any]) -> None:
            loop.call_soon_threadsafe(queue.put_nowait, event)

        def worker() -> None:
            try:
                with get_engine().connect() as connection:
                    result = run_intake_chat(
                        connection, payload, get_settings(), on_event=on_event
                    )
                loop.call_soon_threadsafe(
                    queue.put_nowait,
                    {"type": "result", "response": result.model_dump(mode="json")},
                )
            except HTTPException as exc:
                loop.call_soon_threadsafe(
                    queue.put_nowait, {"type": "error", "detail": str(exc.detail)}
                )
            except (GuardrailInputError, ValueError):
                loop.call_soon_threadsafe(
                    queue.put_nowait, {"type": "error", "detail": "Invalid procurement input"}
                )
            except (SQLAlchemyError, RuntimeError) as exc:
                logger.error(
                    "Database failure during streamed intake chat; correlation_id=%s error_category=%s",
                    current_correlation_id() or "",
                    safe_error_category(exc),
                )
                loop.call_soon_threadsafe(
                    queue.put_nowait,
                    {"type": "error", "detail": "Could not inspect inventory and vendor catalogue in Postgres"},
                )
            except Exception as exc:
                logger.error(
                    "Streamed procurement intake chat failed; correlation_id=%s error_category=%s",
                    current_correlation_id() or "",
                    safe_error_category(exc),
                )
                loop.call_soon_threadsafe(
                    queue.put_nowait, {"type": "error", "detail": "Intake assistant failed"}
                )
            finally:
                loop.call_soon_threadsafe(queue.put_nowait, None)

        task = asyncio.create_task(asyncio.to_thread(worker))
        try:
            while True:
                item = await queue.get()
                if item is None:
                    break
                if item.get("type") == "result":
                    response_data = item["response"]
                    reply_text = response_data.get("reply") or ""
                    words = reply_text.split(" ")
                    chunk_size = 6
                    for i in range(0, len(words), chunk_size):
                        piece = " ".join(words[i : i + chunk_size])
                        if i + chunk_size < len(words):
                            piece += " "
                        yield f"data: {json.dumps({'type': 'delta', 'text': piece})}\n\n"
                        await asyncio.sleep(0.008)
                    yield f"data: {json.dumps({'type': 'complete', 'response': response_data}, default=str)}\n\n"
                else:
                    yield f"data: {json.dumps(item, default=str)}\n\n"
        finally:
            await task

    return StreamingResponse(
        event_generator(),
        media_type="text/event-stream",
        headers={
            "Cache-Control": "no-cache",
            "Connection": "keep-alive",
            "X-Accel-Buffering": "no",
        },
    )


@router.get("/workflows")
def get_procurement_workflows(request_id: str | None = None) -> list[dict]:
    return list_saved_workflows(request_id)
