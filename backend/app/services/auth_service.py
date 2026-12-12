"""Server-side reviewer authentication, scrypt password verification, and session store."""

from __future__ import annotations

from datetime import datetime, timedelta, timezone
import hashlib
import hmac
import os
import re
import secrets
from uuid import uuid4

from fastapi import HTTPException, status
from sqlalchemy import text

from app.schemas.auth import AuthSessionResponse, RegisterReviewerRequest, ReviewerUser

EMAIL_RE = re.compile(r"^[^@\s]+@[^@\s]+\.[^@\s]+$")
SCRYPT_N = 16384
SCRYPT_R = 8
SCRYPT_P = 1


def hash_password(password: str) -> str:
    """Hash a plaintext password using salted scrypt."""
    salt = os.urandom(16)
    derived = hashlib.scrypt(
        password.encode("utf-8"),
        salt=salt,
        n=SCRYPT_N,
        r=SCRYPT_R,
        p=SCRYPT_P,
    )
    return f"scrypt${salt.hex()}${derived.hex()}"


def verify_password(password: str, stored_hash: str) -> bool:
    """Verify a plaintext password against a stored salted scrypt hash."""
    parts = (stored_hash or "").split("$")
    if len(parts) != 3 or parts[0] != "scrypt":
        return False
    try:
        salt = bytes.fromhex(parts[1])
        expected = bytes.fromhex(parts[2])
    except ValueError:
        return False
    derived = hashlib.scrypt(
        password.encode("utf-8"),
        salt=salt,
        n=SCRYPT_N,
        r=SCRYPT_R,
        p=SCRYPT_P,
    )
    return hmac.compare_digest(derived, expected)


def hash_session_token(raw_token: str) -> str:
    """Return the SHA-256 hex digest of an opaque bearer session token."""
    return hashlib.sha256(raw_token.encode("utf-8")).hexdigest()


def _normalize_email(email: str) -> str:
    normalized = email.strip().casefold()
    if not EMAIL_RE.match(normalized):
        raise HTTPException(status_code=422, detail="Enter a valid email address")
    return normalized


def create_session_for_reviewer(
    connection, reviewer: ReviewerUser, *, ttl_hours: int = 12
) -> AuthSessionResponse:
    raw_token = secrets.token_urlsafe(32)
    token_hash = hash_session_token(raw_token)
    expires_at = datetime.now(timezone.utc) + timedelta(hours=ttl_hours)
    connection.execute(
        text(
            """INSERT INTO public.reviewer_sessions (token_hash, reviewer_id, expires_at)
            VALUES (:token_hash, :reviewer_id, :expires_at)"""
        ),
        {
            "token_hash": token_hash,
            "reviewer_id": reviewer.reviewer_id,
            "expires_at": expires_at,
        },
    )
    return AuthSessionResponse(
        access_token=raw_token,
        expires_at=expires_at,
        reviewer=reviewer,
    )


def register_reviewer(
    connection,
    payload: RegisterReviewerRequest,
    *,
    acting_reviewer: ReviewerUser | None = None,
    allow_self_signup: bool = False,
    ttl_hours: int = 12,
) -> AuthSessionResponse:
    """Register a reviewer when bootstrapping the first admin, authorized by admin, or self-signup."""
    email = _normalize_email(payload.email)
    existing_count = int(
        connection.execute(text("SELECT COUNT(*) FROM public.procurement_reviewers")).scalar_one()
    )

    if existing_count == 0:
        assigned_role = "procurement_admin"
    elif acting_reviewer is not None and acting_reviewer.role == "procurement_admin":
        assigned_role = payload.role
    elif allow_self_signup:
        assigned_role = "procurement_reviewer"
    else:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Reviewer registration requires an administrator",
        )

    duplicate = connection.execute(
        text("SELECT 1 FROM public.procurement_reviewers WHERE lower(email)=:email"),
        {"email": email},
    ).first()
    if duplicate is not None:
        raise HTTPException(status_code=409, detail="A reviewer with this email already exists")

    reviewer_id = f"REV-{uuid4().hex[:8].upper()}"
    password_hash = hash_password(payload.password)
    connection.execute(
        text(
            """INSERT INTO public.procurement_reviewers
            (reviewer_id, email, full_name, role, password_hash, is_active)
            VALUES (:id, :email, :name, :role, :password_hash, true)"""
        ),
        {
            "id": reviewer_id,
            "email": email,
            "name": payload.full_name.strip(),
            "role": assigned_role,
            "password_hash": password_hash,
        },
    )
    reviewer = ReviewerUser(
        reviewer_id=reviewer_id,
        email=email,
        full_name=payload.full_name.strip(),
        role=assigned_role,
    )
    return create_session_for_reviewer(connection, reviewer, ttl_hours=ttl_hours)


def authenticate_reviewer(
    connection, email: str, password: str, *, ttl_hours: int = 12
) -> AuthSessionResponse:
    """Verify email/password credentials and return a fresh bearer session."""
    normalized = _normalize_email(email)
    row = connection.execute(
        text(
            """SELECT reviewer_id, email, full_name, role, password_hash, is_active
            FROM public.procurement_reviewers
            WHERE lower(email)=:email"""
        ),
        {"email": normalized},
    ).mappings().first()

    if (
        row is None
        or not row["is_active"]
        or not verify_password(password, row["password_hash"])
    ):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid reviewer email or password",
            headers={"WWW-Authenticate": "Bearer"},
        )

    reviewer = ReviewerUser(
        reviewer_id=row["reviewer_id"],
        email=row["email"],
        full_name=row["full_name"],
        role=row["role"],
    )
    return create_session_for_reviewer(connection, reviewer, ttl_hours=ttl_hours)


def resolve_reviewer_session(connection, raw_token: str) -> ReviewerUser | None:
    """Resolve an opaque session token to an active reviewer or None."""
    if not raw_token or not raw_token.strip():
        return None
    token_hash = hash_session_token(raw_token.strip())
    row = connection.execute(
        text(
            """SELECT r.reviewer_id, r.email, r.full_name, r.role
            FROM public.reviewer_sessions s
            JOIN public.procurement_reviewers r ON r.reviewer_id = s.reviewer_id
            WHERE s.token_hash = :token_hash
              AND s.revoked_at IS NULL
              AND s.expires_at > now()
              AND r.is_active = true"""
        ),
        {"token_hash": token_hash},
    ).mappings().first()
    if row is None:
        return None
    return ReviewerUser(
        reviewer_id=row["reviewer_id"],
        email=row["email"],
        full_name=row["full_name"],
        role=row["role"],
    )


def revoke_reviewer_session(connection, raw_token: str) -> None:
    """Invalidate an active reviewer session."""
    if not raw_token or not raw_token.strip():
        return
    connection.execute(
        text(
            """UPDATE public.reviewer_sessions
            SET revoked_at = now()
            WHERE token_hash = :token_hash AND revoked_at IS NULL"""
        ),
        {"token_hash": hash_session_token(raw_token.strip())},
    )
