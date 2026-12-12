from math import ceil
from secrets import compare_digest

from fastapi import Header, HTTPException, Request, status
from sqlalchemy.exc import SQLAlchemyError

from app.core.config import get_settings
from app.db.session import get_engine
from app.guardrails.rate_limit import RateLimiter
from app.guardrails.results import Status
from app.schemas.auth import ReviewerUser
from app.services.auth_service import resolve_reviewer_session

ALLOWED_APPROVER_ROLES = {"procurement_reviewer", "finance_approver", "procurement_admin"}


def require_rag_access(authorization: str | None = Header(default=None)) -> None:
    configured_token = get_settings().rag_api_token
    expected_token = configured_token.get_secret_value().strip() if configured_token else ""
    supplied_token = extract_bearer_token(authorization)

    if expected_token and supplied_token and compare_digest(supplied_token, expected_token):
        return

    if supplied_token:
        reviewer = get_optional_reviewer(authorization)
        if reviewer is not None and reviewer.role in ALLOWED_APPROVER_ROLES:
            return

    if not expected_token:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="RAG access is not configured",
        )

    raise HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail="A valid RAG access token is required",
        headers={"WWW-Authenticate": "Bearer"},
    )


def extract_bearer_token(authorization: str | None) -> str | None:
    scheme, separator, supplied_token = (authorization or "").partition(" ")
    if not separator or scheme.lower() != "bearer":
        return None
    token = supplied_token.strip()
    return token or None


def get_optional_reviewer(authorization: str | None = Header(default=None)) -> ReviewerUser | None:
    token = extract_bearer_token(authorization)
    if not token:
        return None
    try:
        with get_engine().connect() as connection:
            return resolve_reviewer_session(connection, token)
    except (SQLAlchemyError, RuntimeError, ValueError):
        return None


def require_authenticated_reviewer(
    authorization: str | None = Header(default=None),
) -> ReviewerUser:
    """Authenticate and authorize a reviewer from a verified server-side session token."""
    token = extract_bearer_token(authorization)
    if not token:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Reviewer sign-in is required to approve or reject recommendations",
            headers={"WWW-Authenticate": "Bearer"},
        )
    try:
        with get_engine().connect() as connection:
            reviewer = resolve_reviewer_session(connection, token)
    except (SQLAlchemyError, RuntimeError, ValueError) as exc:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Could not verify reviewer session",
        ) from exc

    if reviewer is None:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Reviewer session is invalid or expired. Please sign in again.",
            headers={"WWW-Authenticate": "Bearer"},
        )
    if reviewer.role not in ALLOWED_APPROVER_ROLES:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Reviewer role is not authorized for procurement decisions",
        )
    return reviewer


# Direct ASGI peer, as resolved by the server. Client-supplied token and identity
# headers do not allocate separate buckets.
_model_quota = RateLimiter(limit=30, window_seconds=60, max_keys=10000)


def require_model_quota(request: Request) -> None:
    result = _model_quota.check(request.client.host if request.client else "unknown-peer")
    if result.status == Status.BLOCK:
        raise HTTPException(
            status_code=429,
            detail="Model request limit exceeded",
            headers={"Retry-After": str(max(1, ceil(result.retry_after_seconds)))},
        )


def require_reviewer_authorization() -> None:
    """Fail closed on unauthenticated or recommendation-only endpoints."""
    raise HTTPException(status_code=403, detail="Authenticated procurement review is unavailable")
