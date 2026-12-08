from secrets import compare_digest

from fastapi import Header, HTTPException, status

from app.core.config import get_settings


def require_rag_access(authorization: str | None = Header(default=None)) -> None:
    configured_token = get_settings().rag_api_token
    if not configured_token or not configured_token.get_secret_value():
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="RAG access is not configured",
        )

    scheme, separator, supplied_token = (authorization or "").partition(" ")
    if (
        not separator
        or scheme.lower() != "bearer"
        or not compare_digest(supplied_token, configured_token.get_secret_value())
    ):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="A valid RAG access token is required",
            headers={"WWW-Authenticate": "Bearer"},
        )
