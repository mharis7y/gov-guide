from __future__ import annotations

import argparse
import asyncio
import logging
from datetime import datetime, timezone

from app.core.config import DEPARTMENT_META, ROOT_DIR
from app.db.supabase_client import get_supabase_client
from app.ingestion.chunker import chunk_document
from app.ingestion.parser import fetch_and_parse_url, parse_frontmatter_markdown
from app.retrieval.bm25_index import get_bm25_store
from app.retrieval.pgvector_store import supersede_department_pgvector, upsert_chunks_pgvector

logging.basicConfig(level=logging.INFO, format="%(asctime)s [%(levelname)s] %(message)s")
logger = logging.getLogger(__name__)


async def seed_curated_guides() -> None:
    """Ingest curated Markdown guides from data/verified_guides/ into Supabase, Qdrant, and BM25."""
    guides_dir = ROOT_DIR / "data" / "verified_guides"
    sb = get_supabase_client()
    bm25 = get_bm25_store()

    for md_path in sorted(guides_dir.glob("*.md")):
        raw = md_path.read_text(encoding="utf-8")
        parsed = parse_frontmatter_markdown(raw)
        dept = parsed.metadata.get("department") or md_path.stem
        meta = DEPARTMENT_META.get(dept, {})
        doc_id = f"curated-{dept}-{parsed.content_hash[:10]}"

        if sb is not None:
            dept_row = sb.table("departments").select("id").eq("slug", dept).limit(1).execute()
            if dept_row.data:
                dept_id = dept_row.data[0]["id"]
                existing = (
                    sb.table("documents")
                    .select("id, content_hash, version")
                    .eq("department_slug", dept)
                    .eq("status", "active")
                    .limit(1)
                    .execute()
                )
                if existing.data and existing.data[0]["content_hash"] == parsed.content_hash:
                    logger.info("[%s] Unchanged (hash=%s)", dept, parsed.content_hash[:10])
                    continue
                next_version = (existing.data[0]["version"] + 1) if existing.data else 1
                sb.table("documents").update({"status": "superseded"}).eq(
                    "department_slug", dept
                ).eq("status", "active").execute()
                sb.table("documents").insert(
                    {
                        "department_id": dept_id,
                        "department_slug": dept,
                        "title": parsed.title,
                        "source_url": parsed.source_url or meta.get("official_portal_url", ""),
                        "source_mode": "curated_md",
                        "content_hash": parsed.content_hash,
                        "version": next_version,
                        "status": "active",
                    }
                ).execute()

        chunks = chunk_document(
            doc_id=doc_id,
            department=dept,
            service_type=parsed.metadata.get("service_type", dept),
            jurisdiction=parsed.metadata.get("jurisdiction", meta.get("jurisdiction", "Pakistan")),
            source_title=parsed.title,
            source_url=parsed.source_url or meta.get("official_portal_url", ""),
            content_hash=parsed.content_hash,
            text=parsed.text,
            version=1,
            status="active",
            effective_date=parsed.metadata.get("effective_date", "2026-12-25"),
            last_verified=parsed.metadata.get("last_verified", "2026-12-25"),
            volatility=parsed.metadata.get("volatility", "static_rule"),
        )
        supersede_department_pgvector(dept, exclude_doc_id=doc_id)
        pg_upserted = await upsert_chunks_pgvector(chunks)
        bm25.supersede_department(dept, exclude_doc_id=doc_id)
        bm25.add_chunks(chunks)
        logger.info("[%s] Seeded %d chunks (pgvector=%d)", dept, len(chunks), pg_upserted)


async def check_live_sources() -> None:
    """Daily SHA-256 change detector for official portal URLs (fails safe on 403/timeout)."""
    sb = get_supabase_client()
    if sb is None:
        logger.warning("Supabase not configured; checking DEPARTMENT_META URLs only.")
        for dept, meta in DEPARTMENT_META.items():
            url = meta["official_portal_url"]
            doc, err = await fetch_and_parse_url(url)
            if err:
                logger.warning("[%s] Scrape warning (existing chunks preserved): %s", dept, err)
            else:
                logger.info("[%s] Live URL reachable (%s), hash=%s", dept, url, doc.content_hash[:12])
        return

    res = sb.table("documents").select("*").eq("status", "active").execute()
    now_iso = datetime.now(timezone.utc).isoformat()
    for row in res.data or []:
        url = row["source_url"]
        dept = row["department_slug"]
        doc, err = await fetch_and_parse_url(url)
        if err or doc is None:
            logger.warning("[%s] Scrape failed (%s) — preserving active chunks.", dept, err)
            continue

        sb.table("documents").update({"last_checked_at": now_iso}).eq("id", row["id"]).execute()
        if doc.content_hash != row["content_hash"]:
            logger.info("[%s] Drift detected at %s! Flagging for Admin review.", dept, url)
            sb.table("outdated_reports").insert(
                {
                    "document_id": row["id"],
                    "department_slug": dept,
                    "reported_source_url": url,
                    "issue_type": "drift_detected",
                    "user_note": f"Daily check detected SHA-256 change ({row['content_hash'][:8]} -> {doc.content_hash[:8]}).",
                    "status": "open",
                }
            ).execute()
        else:
            logger.info("[%s] Verified unchanged (%s).", dept, url)


def main() -> None:
    parser = argparse.ArgumentParser(description="GovGuide RAG Ingestion & Daily Change Check")
    parser.add_argument("--seed-local", action="store_true", help="Seed curated Markdown guides")
    parser.add_argument("--check-live", action="store_true", help="Run daily SHA-256 URL check")
    args = parser.parse_args()

    if args.seed_local:
        asyncio.run(seed_curated_guides())
    if args.check_live or not args.seed_local:
        asyncio.run(check_live_sources())


if __name__ == "__main__":
    main()
