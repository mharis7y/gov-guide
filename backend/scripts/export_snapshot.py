"""Read-only snapshot of what the live database can answer from.

Writes the ACTIVE documents and their ACTIVE chunks (text, section, source link, version) to a
JSON file in `backups/` at the repo root. That folder is ignored by git. It changes nothing in
the database and never prints or saves any key.

    cd backend
    python -m scripts.export_snapshot

Vectors are left out on purpose: they are big and unreadable, and the guides in git can be loaded
again (`python -m app.ingestion.sync_job --seed-local --force`) which makes new ones.
"""
from __future__ import annotations

import argparse
import json
import sys
from datetime import datetime, timezone
from pathlib import Path

from app.core.config import ROOT_DIR
from app.db.supabase_client import get_supabase_client

DOCUMENT_COLUMNS = (
    "id", "department_slug", "title", "source_url", "source_mode", "content_hash", "version", "status",
    "effective_date", "last_verified_at", "last_checked_at", "created_at",
)
CHUNK_COLUMNS = (
    "chunk_id", "doc_id", "department", "service_type", "jurisdiction", "section_title", "source_title",
    "source_url", "content_hash", "version", "status", "effective_date", "last_verified", "volatility",
    "chunk_text", "conditional_docs",
)
ROW_LIMIT = 1000  # the most rows one request returns from Supabase


def _fetch(sb, table: str, columns, order_note: str):
    rows = sb.table(table).select(",".join(columns)).eq("status", "active").execute().data or []
    if len(rows) >= ROW_LIMIT:
        print(f"WARNING: {table} returned {len(rows)} rows, the snapshot may be cut short ({order_note}).")
    return [{k: r.get(k) for k in columns} for r in rows]


def build_snapshot(sb) -> dict:
    documents = _fetch(sb, "documents", DOCUMENT_COLUMNS, "documents")
    chunks = _fetch(sb, "document_chunks", CHUNK_COLUMNS, "chunks")
    documents.sort(key=lambda d: (d["department_slug"] or "", d["version"] or 0))
    chunks.sort(key=lambda c: (c["department"] or "", c["version"] or 0, c["section_title"] or ""))
    return {
        "exported_at": datetime.now(timezone.utc).isoformat(timespec="seconds"),
        "note": "Active rows only. No vectors, no keys. Load the guides again with --seed-local --force.",
        "counts": {
            "documents": len(documents),
            "chunks": len(chunks),
            "chunks_by_department": {
                d: sum(1 for c in chunks if c["department"] == d) for d in sorted({c["department"] for c in chunks})
            },
        },
        "documents": documents,
        "chunks": chunks,
    }


def write_snapshot(snapshot: dict, out_dir: Path) -> Path:
    out_dir.mkdir(parents=True, exist_ok=True)
    stamp = datetime.now(timezone.utc).strftime("%Y%m%d-%H%M%S")
    path = out_dir / f"snapshot-{stamp}.json"
    path.write_text(json.dumps(snapshot, indent=2, ensure_ascii=False), encoding="utf-8")
    return path


def main() -> int:
    parser = argparse.ArgumentParser(description="Read-only snapshot of active documents and chunks")
    parser.add_argument("--out", default=str(ROOT_DIR / "backups"), help="folder for the file (default: backups/ in the repo, ignored by git)")
    args = parser.parse_args()

    sb = get_supabase_client()
    if sb is None:
        print("FAIL: SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are not set in backend/.env")
        return 1
    snapshot = build_snapshot(sb)
    path = write_snapshot(snapshot, Path(args.out))
    counts = snapshot["counts"]
    print(f"OK: {counts['documents']} documents, {counts['chunks']} chunks -> {path}")
    for dept, n in counts["chunks_by_department"].items():
        print(f"    {dept}: {n} chunks")
    return 0


if __name__ == "__main__":
    sys.exit(main())
