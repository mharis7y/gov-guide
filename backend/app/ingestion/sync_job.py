from __future__ import annotations

import argparse
import asyncio
import json
import logging
from datetime import datetime, timezone
from typing import Dict, List, Optional

from app.core.config import DEPARTMENT_META, ROOT_DIR
from app.db.supabase_client import get_supabase_client
from app.ingestion.cache_hooks import clear_query_cache
from app.ingestion.chunker import chunk_document
from app.ingestion.parser import fetch_and_parse_url, parse_frontmatter_markdown
from app.retrieval.bm25_index import get_bm25_store
from app.retrieval.pgvector_store import supersede_department_pgvector, upsert_chunks_pgvector

logging.basicConfig(level=logging.INFO, format="%(asctime)s [%(levelname)s] %(message)s")
logger = logging.getLogger(__name__)


async def seed_curated_guides(force: bool = False) -> None:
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

        next_version = 1
        old_doc_ids: list = []
        dept_id = None
        if sb is not None:
            dept_row = sb.table("departments").select("id").eq("slug", dept).limit(1).execute()
            if dept_row.data:
                dept_id = dept_row.data[0]["id"]
                existing = (
                    sb.table("documents")
                    .select("id, content_hash, version")
                    .eq("department_slug", dept)
                    .eq("status", "active")
                    .execute()
                )
                if not force and existing.data and any(r["content_hash"] == parsed.content_hash for r in existing.data):
                    logger.info("[%s] Unchanged (hash=%s)", dept, parsed.content_hash[:10])
                    continue
                if existing.data:
                    next_version = max(r["version"] for r in existing.data) + 1
                    old_doc_ids = [r["id"] for r in existing.data]

        chunks = chunk_document(
            doc_id=doc_id,
            department=dept,
            service_type=parsed.metadata.get("service_type", dept),
            jurisdiction=parsed.metadata.get("jurisdiction", meta.get("jurisdiction", "Pakistan")),
            source_title=parsed.title,
            source_url=parsed.source_url or meta.get("official_portal_url", ""),
            content_hash=parsed.content_hash,
            text=parsed.text,
            version=next_version,
            status="active",
            effective_date=parsed.metadata.get("effective_date", "2026-12-25"),
            last_verified=parsed.metadata.get("last_verified", "2026-12-25"),
            volatility=parsed.metadata.get("volatility", "static_rule"),
        )

        # SAFE ORDER: save the NEW version first. Switch the OLD one off only if the save worked.
        # (NFR-05: a failed run must never leave a department without active chunks.)
        pg_upserted = await upsert_chunks_pgvector(chunks)
        if sb is not None and pg_upserted != len(chunks):
            logger.error(
                "[%s] Saved %d of %d chunks. Keeping the old version active; nothing was superseded.",
                dept, pg_upserted, len(chunks),
            )
            continue

        if sb is not None and dept_id is not None:
            (
                sb.table("documents")
                .insert(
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
                )
                .execute()
            )
            for old_id in old_doc_ids:
                sb.table("documents").update({"status": "superseded"}).eq("id", old_id).execute()

        supersede_department_pgvector(dept, exclude_doc_id=doc_id)
        bm25.supersede_department(dept, exclude_doc_id=doc_id)
        bm25.add_chunks(chunks)
        if sb is not None:  # saved answers for this department are now out of date
            try:
                logger.info("[%s] Cleared %d saved answers", dept, clear_query_cache(sb, dept))
            except Exception as exc:
                logger.warning("[%s] Cache clearing failed: %s", dept, exc)
        logger.info("[%s] Seeded %d chunks (pgvector=%d)", dept, len(chunks), pg_upserted)


# Pages the daily check downloads for each guide. The FIRST page is the one that holds the guide's
# key facts (fees, days, rates), the others hold the steps. Kept here, not in the database, so a
# change to this list works without re-seeding.
LIVE_WATCH: Dict[str, List[str]] = {
    "nadra": [
        "https://www.nadra.gov.pk/feeStructure",
        "https://www.nadra.gov.pk/identityDocument/cnic",
    ],
    "dgip_passport": [
        "https://dgip.gov.pk/passport/ordinary-passport.php",
        "https://dgip.gov.pk/eServices/online-passport.php",
    ],
    "vehicle_traffic": ["https://www.kpexcise.gov.pk/new/mvtax/"],
    "domicile": ["https://cfc.kp.gov.pk/Application/Application/CheckList"],
}

# Pages whose real content is loaded by JavaScript after the page opens. The daily check only
# downloads the empty shell, so it cannot see changes to the facts. Say so instead of "verified".
SHELL_ONLY_PAGES: Dict[str, str] = {
    "domicile": "the CFC checklist loads its document list separately, so changes to it are NOT detected",
}


def _load_baseline(raw: Optional[str]) -> Optional[Dict[str, str]]:
    """live_hash holds a JSON map {page url: hash}. An old single hash (or nothing) means no baseline."""
    if not raw:
        return None
    try:
        data = json.loads(raw)
    except ValueError:
        return None
    return data if isinstance(data, dict) else None


async def check_live_sources() -> None:
    """Daily SHA-256 change detector for official pages (fails safe on 403/timeout)."""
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
    full: List[str] = []
    not_full: List[str] = []
    for row in res.data or []:
        dept = row["department_slug"]
        urls = LIVE_WATCH.get(dept) or [row["source_url"]]
        pages: Dict[str, str] = {}
        failed: List[str] = []
        for url in urls:
            doc, err = await fetch_and_parse_url(url)
            if err or doc is None:
                failed.append(url)
                logger.warning("[%s] NOT checked today: %s (%s). Existing chunks preserved.", dept, url, err)
            else:
                pages[url] = doc.content_hash
        if not pages:
            not_full.append(dept)
            continue

        # Compare each page with the LIVE hash we saved earlier, not with the curated Markdown hash
        # (those two texts are never the same, so that always looked like drift).
        baseline = _load_baseline(row.get("live_hash"))
        changed: List[str] = []
        if baseline is None:
            merged = dict(pages)
            logger.info("[%s] Saved first live baseline for %d page(s).", dept, len(pages))
        else:
            merged = dict(baseline)
            for url, h in pages.items():
                if url not in baseline:
                    merged[url] = h
                    logger.info("[%s] Saved first baseline for a new page: %s", dept, url)
                elif baseline[url] != h:
                    changed.append(url)
        if merged != baseline:
            try:
                sb.table("documents").update({"live_hash": json.dumps(merged, sort_keys=True)}).eq("id", row["id"]).execute()
            except Exception as exc:
                logger.warning("[%s] Could not save live_hash (run migration 002?): %s", dept, exc)

        shell_note = SHELL_ONLY_PAGES.get(dept)
        if not failed and not shell_note:  # only a complete, readable check moves the "last checked" date
            sb.table("documents").update({"last_checked_at": now_iso}).eq("id", row["id"]).execute()

        if changed:
            logger.info("[%s] Drift detected at %s! Flagging for Admin review.", dept, ", ".join(changed))
            already = (
                sb.table("outdated_reports")
                .select("id")
                .eq("document_id", row["id"])
                .eq("issue_type", "drift_detected")
                .eq("status", "open")
                .limit(1)
                .execute()
            )
            if not already.data:  # one open report per document, not one per day
                sb.table("outdated_reports").insert(
                    {
                        "document_id": row["id"],
                        "department_slug": dept,
                        "reported_source_url": changed[0],
                        "issue_type": "drift_detected",
                        "user_note": "Daily check detected a SHA-256 change on: " + ", ".join(changed),
                        "status": "open",
                    }
                ).execute()
            not_full.append(dept)
        elif failed:
            logger.info("[%s] No change on %d of %d page(s); the others could NOT be checked.", dept, len(pages), len(urls))
            not_full.append(dept)
        elif shell_note:
            logger.info("[%s] Page reachable and unchanged, but %s. Check it by hand.", dept, shell_note)
            not_full.append(dept)
        else:
            logger.info("[%s] Verified unchanged (%d page(s)).", dept, len(urls))
            full.append(dept)
    logger.info("Daily check summary. Fully checked: %s. Not fully checked: %s.", full or "none", not_full or "none")


def main() -> None:
    parser = argparse.ArgumentParser(description="GovGuide RAG Ingestion & Daily Change Check")
    parser.add_argument("--seed-local", action="store_true", help="Seed curated Markdown guides")
    parser.add_argument("--check-live", action="store_true", help="Run daily SHA-256 URL check")
    parser.add_argument(
        "--force",
        action="store_true",
        help="With --seed-local: load a guide again even if its text did not change (use after a chunker change)",
    )
    args = parser.parse_args()

    if args.seed_local:
        asyncio.run(seed_curated_guides(force=args.force))
    if args.check_live or not args.seed_local:
        asyncio.run(check_live_sources())


if __name__ == "__main__":
    main()
