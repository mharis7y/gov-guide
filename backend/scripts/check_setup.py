"""One-minute setup check for a Supabase test project. Prints OK or FAIL for each step, never prints a key.

Run from the backend folder (keys go ONLY in backend/.env):
    python -m scripts.check_setup
"""
from __future__ import annotations

import asyncio


def check_env(settings) -> list[tuple[str, bool, str]]:
    """Which of the three needed settings are filled in? Names only, never values."""
    need = {
        "SUPABASE_URL": settings.supabase_url,
        "SUPABASE_SERVICE_ROLE_KEY": settings.supabase_service_role_key,
        "GEMINI_API_KEY": settings.gemini_api_key,
    }
    return [(name, bool(value.strip()), "filled in" if value.strip() else "EMPTY: add it to backend/.env")
            for name, value in need.items()]


def check_database(sb) -> tuple[bool, str]:
    try:
        rows = sb.table("departments").select("slug").execute().data or []
    except Exception as exc:  # noqa: BLE001
        return False, f"cannot read table 'departments' ({type(exc).__name__}). Did the SQL file run? Is the URL right?"
    slugs = sorted(r["slug"] for r in rows)
    want = ["dgip_passport", "domicile", "nadra", "vehicle_traffic"]
    if slugs != want:
        return False, f"departments has {slugs}, expected {want}. Run the SQL file again."
    try:
        sb.table("documents").select("live_hash").limit(1).execute()
    except Exception as exc:  # noqa: BLE001
        return False, f"column documents.live_hash is missing ({type(exc).__name__}). Run the whole SQL file again."
    return True, "4 departments found, live_hash column exists"


async def check_embedding() -> tuple[bool, str]:
    from app.retrieval.pgvector_store import EMBED_DIMS, embed_text
    vec = await embed_text("passport fee", task_type="RETRIEVAL_QUERY")
    if vec is None:
        return False, "Gemini embedding failed. Check GEMINI_API_KEY and GEMINI_EMBEDDING_MODEL."
    return len(vec) == EMBED_DIMS, f"got a vector of {len(vec)} numbers"


async def main() -> int:
    from app.core.config import get_settings
    from app.db.supabase_client import get_supabase_client
    settings = get_settings()
    print(f"Embedding model: {settings.gemini_embedding_model}")
    results = check_env(settings)
    for name, ok, msg in results:
        print(f"{'OK  ' if ok else 'FAIL'} {name}: {msg}")
    if not all(ok for _, ok, _ in results):
        return 1
    sb = get_supabase_client()
    ok_db, msg = check_database(sb) if sb is not None else (False, "Supabase client could not start (check the URL)")
    print(f"{'OK  ' if ok_db else 'FAIL'} database: {msg}")
    ok_emb, msg = await check_embedding()
    print(f"{'OK  ' if ok_emb else 'FAIL'} embedding: {msg}")
    return 0 if ok_db and ok_emb else 1


if __name__ == "__main__":
    raise SystemExit(asyncio.run(main()))
