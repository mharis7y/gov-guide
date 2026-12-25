"""Cache invalidation hook for the ingestion job (written by Hassan, adapted to the Supabase schema).

WHY: query_cache stores finished answers. When a guide changes, the saved answers for that
department are out of date, so they must be deleted after the new chunks are safely saved.
"""
from __future__ import annotations

from app.core.config import DEPARTMENT_META


def clear_query_cache(sb, department_slug: str) -> int:
    """Delete the saved answers of ONE department (and the cross-department "all" answers).

    Refuses any slug that is not a real department, so a typo or an empty value can never
    turn into "delete everything". Returns the number of deleted rows.
    """
    if department_slug not in DEPARTMENT_META:
        raise ValueError(f"unknown department: {department_slug!r}")
    res = sb.table("query_cache").delete().in_("department_slug", [department_slug, "all"]).execute()
    return len(res.data or [])
