from __future__ import annotations

import logging
from dataclasses import dataclass
from typing import Optional

import jwt
from fastapi import Depends, HTTPException, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer

from app.core.config import get_settings
from app.db.supabase_client import get_supabase_client

logger = logging.getLogger(__name__)
bearer_scheme = HTTPBearer(auto_error=False)


@dataclass
class AuthenticatedUser:
    user_id: str
    email: Optional[str]
    role: str


def _extract_role(payload: dict) -> str:
    app_meta = payload.get("app_metadata") or {}
    user_meta = payload.get("user_metadata") or {}
    return (
        app_meta.get("role")
        or user_meta.get("role")
        or payload.get("role")
        or "authenticated"
    )


def get_optional_user(
    credentials: Optional[HTTPAuthorizationCredentials] = Depends(bearer_scheme),
) -> Optional[AuthenticatedUser]:
    """Decode Supabase JWT if provided; returns None when anonymous."""
    if not credentials or not credentials.credentials:
        return None

    token = credentials.credentials
    settings = get_settings()

    if settings.supabase_jwt_secret:
        try:
            payload = jwt.decode(
                token,
                settings.supabase_jwt_secret,
                algorithms=["HS256"],
                audience="authenticated",
            )
            return AuthenticatedUser(
                user_id=str(payload.get("sub", "")),
                email=payload.get("email"),
                role=str(_extract_role(payload)).lower(),
            )
        except jwt.PyJWTError as exc:
            logger.warning("JWT validation failed: %s", exc)
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Invalid or expired authentication token.",
            )

    # Fallback: verify token via Supabase Auth API when JWT secret is not set locally
    sb = get_supabase_client()
    if sb is not None:
        try:
            user_resp = sb.auth.get_user(token)
            user = getattr(user_resp, "user", None)
            if user:
                app_meta = getattr(user, "app_metadata", {}) or {}
                user_meta = getattr(user, "user_metadata", {}) or {}
                role = (
                    app_meta.get("role")
                    or user_meta.get("role")
                    or getattr(user, "role", "authenticated")
                )
                return AuthenticatedUser(
                    user_id=str(user.id),
                    email=getattr(user, "email", None),
                    role=str(role).lower(),
                )
        except Exception as exc:
            logger.warning("Supabase token verification failed: %s", exc)

    raise HTTPException(
        status_code=status.HTTP_403_FORBIDDEN,
        detail="Invalid or unverifiable authentication token.",
    )


def require_admin(
    user: Optional[AuthenticatedUser] = Depends(get_optional_user),
) -> AuthenticatedUser:
    """Enforce Admin RBAC (role == 'admin') on all /api/admin/* routes."""
    if user is None or user.role != "admin":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Admin privileges required.",
        )
    return user
