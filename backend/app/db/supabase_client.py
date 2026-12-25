from __future__ import annotations

import logging
from functools import lru_cache
from typing import Optional

from supabase import Client, create_client

from app.core.config import get_settings

logger = logging.getLogger(__name__)


@lru_cache(maxsize=1)
def get_supabase_client() -> Optional[Client]:
    """Return a cached Supabase client using service role key (preferred) or publishable key."""
    settings = get_settings()
    key = settings.supabase_service_role_key or settings.supabase_publishable_key
    if not settings.supabase_url or not key:
        logger.warning("Supabase URL or key is missing; Supabase client disabled.")
        return None
    try:
        return create_client(settings.supabase_url, key)
    except Exception as exc:
        logger.error("Failed to initialize Supabase client: %s", exc)
        return None
