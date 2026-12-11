from math import ceil
from secrets import compare_digest

from fastapi import Header, HTTPException, Request, status

from app.core.config import get_settings
from app.guardrails.rate_limit import RateLimiter
from app.guardrails.results import Status


def require_rag_access(authorization: str | None = Header(default=None)) -> None:
    configured_token = get_settings().rag_api_token
    expected_token = configured_token.get_secret_value().strip() if configured_token else ""
    if not expected_token:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="RAG access is not configured",
        )

    scheme, separator, supplied_token = (authorization or "").partition(" ")
    if (
        not separator
        or scheme.lower() != "bearer"
        or not compare_digest(supplied_token.strip(), expected_token)
    ):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="A valid RAG access token is required",
            headers={"WWW-Authenticate": "Bearer"},
        )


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
    """Fail closed until the deployment has verified reviewer principals and roles."""
    raise HTTPException(status_code=403, detail="Authenticated procurement review is unavailable")
