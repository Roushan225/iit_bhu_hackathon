from __future__ import annotations

from fastapi import APIRouter, Depends, Header, HTTPException, status
from sqlalchemy import text
from sqlalchemy.exc import SQLAlchemyError

from app.api.auth import (
    extract_bearer_token,
    get_optional_reviewer,
    require_authenticated_reviewer,
)
from app.core.config import get_settings
from app.db.session import get_engine
from app.schemas.auth import (
    AuthSessionResponse,
    LoginReviewerRequest,
    RegisterReviewerRequest,
    ReviewerUser,
)
from app.services.auth_service import (
    authenticate_reviewer,
    register_reviewer,
    revoke_reviewer_session,
)

router = APIRouter(prefix="/api/auth", tags=["authentication"])


@router.get("/setup")
def reviewer_auth_setup() -> dict[str, bool]:
    settings = get_settings()
    try:
        with get_engine().connect() as connection:
            has_reviewers = (
                int(connection.execute(text("SELECT COUNT(*) FROM public.procurement_reviewers")).scalar_one())
                > 0
            )
    except (SQLAlchemyError, RuntimeError, ValueError) as exc:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Authentication database tables are not initialized",
        ) from exc
    return {
        "has_reviewers": has_reviewers,
        "self_signup_enabled": bool(settings.allow_reviewer_self_signup),
    }


@router.post("/register", response_model=AuthSessionResponse, status_code=status.HTTP_201_CREATED)
def register_reviewer_account(
    payload: RegisterReviewerRequest,
    acting_reviewer: ReviewerUser | None = Depends(get_optional_reviewer),
) -> AuthSessionResponse:
    settings = get_settings()
    try:
        with get_engine().begin() as connection:
            return register_reviewer(
                connection,
                payload,
                acting_reviewer=acting_reviewer,
                allow_self_signup=bool(settings.allow_reviewer_self_signup),
                ttl_hours=settings.reviewer_session_ttl_hours,
            )
    except HTTPException:
        raise
    except (SQLAlchemyError, RuntimeError, ValueError) as exc:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Could not register reviewer account",
        ) from exc


@router.post("/login", response_model=AuthSessionResponse)
def login_reviewer_account(payload: LoginReviewerRequest) -> AuthSessionResponse:
    settings = get_settings()
    try:
        with get_engine().begin() as connection:
            return authenticate_reviewer(
                connection,
                payload.email,
                payload.password,
                ttl_hours=settings.reviewer_session_ttl_hours,
            )
    except HTTPException:
        raise
    except (SQLAlchemyError, RuntimeError, ValueError) as exc:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Could not sign in reviewer",
        ) from exc


@router.get("/me", response_model=ReviewerUser)
def get_current_reviewer_profile(
    reviewer: ReviewerUser = Depends(require_authenticated_reviewer),
) -> ReviewerUser:
    return reviewer


@router.post("/logout", status_code=status.HTTP_204_NO_CONTENT)
def logout_reviewer_account(authorization: str | None = Header(default=None)) -> None:
    token = extract_bearer_token(authorization)
    if not token:
        return
    try:
        with get_engine().begin() as connection:
            revoke_reviewer_session(connection, token)
    except (SQLAlchemyError, RuntimeError, ValueError):
        return
