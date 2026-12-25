from __future__ import annotations

from fastapi import APIRouter

from app.core.config import get_settings
from app.core.schemas import HealthResponse
from app.db.supabase_client import get_supabase_client

router = APIRouter(prefix="/api", tags=["health"])


@router.api_route("/health", methods=["GET", "HEAD"], response_model=HealthResponse)
async def health_check() -> HealthResponse:
    settings = get_settings()
    sb_status = "down"
    pgvector_status = "down"
    active_sources = 0

    sb = get_supabase_client()
    if sb is not None:
        try:
            res = sb.table("documents").select("id", count="exact").eq("status", "active").execute()
            sb_status = "up"
            active_sources = res.count or len(res.data or [])
        except Exception:
            try:
                sb.table("departments").select("id").limit(1).execute()
                sb_status = "up"
            except Exception:
                sb_status = "down"

        if sb_status == "up":
            try:
                sb.table("document_chunks").select("chunk_id").limit(1).execute()
                pgvector_status = "up"
            except Exception:
                pgvector_status = "down"

    overall = "ok" if (sb_status == "up" and pgvector_status == "up") else "degraded"
    return HealthResponse(
        status=overall,
        supabase=sb_status,
        pgvector=pgvector_status,
        active_sources=active_sources,
        llm_providers={
            "groq_configured": bool(settings.groq_api_key),
            "gemini_configured": bool(settings.gemini_api_key),
            "openrouter_configured": bool(settings.openrouter_api_key),
        },
    )
