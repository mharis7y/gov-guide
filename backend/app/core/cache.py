from __future__ import annotations

import hashlib
import logging
import re
from datetime import datetime, timedelta, timezone
from typing import Optional

from app.core.config import get_settings
from app.db.supabase_client import get_supabase_client

logger = logging.getLogger(__name__)


def normalize_query(query: str) -> str:
    """Normalize query for deterministic cache keys (SRS FR-04)."""
    cleaned = " ".join(query.lower().strip().split())
    cleaned = re.sub(r"[?!.,]+$", "", cleaned)
    return cleaned


def build_cache_key(
    normalized_query: str,
    department_slug: Optional[str],
    corpus_version_hash: str = "v1",
) -> str:
    raw = f"{department_slug or 'all'}:{corpus_version_hash}:{normalized_query}"
    return hashlib.sha256(raw.encode("utf-8")).hexdigest()


def get_corpus_version_hash(department_slug: Optional[str]) -> str:
    """Compute a short hash of active document hashes for cache-busting."""
    sb = get_supabase_client()
    if sb is None:
        return "local"
    try:
        query = sb.table("documents").select("content_hash").eq("status", "active")
        if department_slug:
            query = query.eq("department_slug", department_slug)
        res = query.execute()
        hashes = sorted(row["content_hash"] for row in (res.data or []) if row.get("content_hash"))
        if not hashes:
            return "empty"
        return hashlib.sha256("|".join(hashes).encode("utf-8")).hexdigest()[:16]
    except Exception as exc:
        logger.debug("Could not fetch corpus version hash: %s", exc)
        return "fallback"


def get_cached_response(cache_key: str) -> Optional[dict]:
    """Return cached JSON response from Supabase query_cache if unexpired."""
    sb = get_supabase_client()
    if sb is None:
        return None
    try:
        now_iso = datetime.now(timezone.utc).isoformat()
        res = (
            sb.table("query_cache")
            .select("response_json, hit_count")
            .eq("cache_key", cache_key)
            .gt("expires_at", now_iso)
            .limit(1)
            .execute()
        )
        if not res.data:
            return None
        row = res.data[0]
        # Best-effort hit_count increment
        try:
            sb.table("query_cache").update({"hit_count": (row.get("hit_count") or 0) + 1}).eq(
                "cache_key", cache_key
            ).execute()
        except Exception:
            pass
        payload = dict(row["response_json"])
        payload["cached"] = True
        return payload
    except Exception as exc:
        logger.warning("Cache lookup failed: %s", exc)
        return None


def set_cached_response(
    cache_key: str,
    department_slug: Optional[str],
    normalized_query: str,
    response_json: dict,
    provider_used: str,
    corpus_version_hash: str,
) -> None:
    """Persist grounded response in Supabase query_cache."""
    sb = get_supabase_client()
    if sb is None:
        return
    settings = get_settings()
    expires_at = (
        datetime.now(timezone.utc) + timedelta(hours=settings.cache_ttl_hours)
    ).isoformat()
    try:
        sb.table("query_cache").upsert(
            {
                "cache_key": cache_key,
                "department_slug": department_slug or "all",
                "normalized_query": normalized_query,
                "response_json": response_json,
                "provider_used": provider_used,
                "source_hash_bundle": corpus_version_hash,
                "expires_at": expires_at,
            }
        ).execute()
    except Exception as exc:
        logger.warning("Cache write failed: %s", exc)


def invalidate_department_cache(department_slug: str) -> None:
    """Purge cached answers for a department (and cross-department 'all' queries) on re-index."""
    sb = get_supabase_client()
    if sb is None:
        return
    try:
        sb.table("query_cache").delete().in_("department_slug", [department_slug, "all"]).execute()
    except Exception as exc:
        logger.warning("Cache invalidation failed for %s: %s", department_slug, exc)
