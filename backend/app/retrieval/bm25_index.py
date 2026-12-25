from __future__ import annotations

import logging
import re
from pathlib import Path
from typing import Dict, List, Optional

from rank_bm25 import BM25Okapi

from app.core.config import ROOT_DIR
from app.ingestion.chunker import GuideChunk, chunk_document
from app.ingestion.parser import parse_frontmatter_markdown

logger = logging.getLogger(__name__)


def _tokenize(text: str) -> List[str]:
    """Tokenize preserving form codes like b-form, crc, cnic-f, e-services."""
    return re.findall(r"[a-z0-9]+(?:-[a-z0-9]+)?", text.lower())


class BM25Store:
    """In-process lexical index with strict status='active' & department pre-filtering."""

    def __init__(self) -> None:
        self._chunks: List[dict] = []
        self._loaded_from_disk: bool = False

    def clear(self) -> None:
        self._chunks = []
        self._loaded_from_disk = True

    def add_chunks(self, chunks: List[GuideChunk | dict]) -> None:
        for ch in chunks:
            payload = ch.to_payload() if isinstance(ch, GuideChunk) else dict(ch)
            self._chunks.append(payload)
        self._loaded_from_disk = True

    def supersede_department(self, department: str, exclude_doc_id: Optional[str] = None) -> None:
        """Mark older chunks for a department as status='superseded'."""
        for ch in self._chunks:
            if ch.get("department") == department and ch.get("doc_id") != exclude_doc_id:
                ch["status"] = "superseded"
                ch["is_active"] = False

    def supersede_doc(self, doc_id: str) -> None:
        for ch in self._chunks:
            if ch.get("doc_id") == doc_id:
                ch["status"] = "superseded"
                ch["is_active"] = False

    def load_verified_guides(self, guides_dir: Optional[Path] = None) -> int:
        """Load curated official Markdown guides from data/verified_guides/."""
        target_dir = guides_dir or (ROOT_DIR / "data" / "verified_guides")
        if not target_dir.exists():
            logger.warning("Verified guides directory not found: %s", target_dir)
            self._loaded_from_disk = True
            return 0

        loaded = 0
        for md_path in sorted(target_dir.glob("*.md")):
            raw = md_path.read_text(encoding="utf-8")
            parsed = parse_frontmatter_markdown(raw)
            meta = parsed.metadata
            dept = meta.get("department") or md_path.stem
            chunks = chunk_document(
                doc_id=f"curated-{dept}-v1",
                department=dept,
                service_type=meta.get("service_type", dept),
                jurisdiction=meta.get("jurisdiction", "Pakistan"),
                source_title=parsed.title,
                source_url=parsed.source_url,
                content_hash=parsed.content_hash,
                text=parsed.text,
                version=1,
                status="active",
                effective_date=meta.get("effective_date", "2026-12-25"),
                last_verified=meta.get("last_verified", "2026-12-25"),
                volatility=meta.get("volatility", "static_rule"),
            )
            self.add_chunks(chunks)
            loaded += len(chunks)
        self._loaded_from_disk = True
        return loaded

    def ensure_loaded(self) -> None:
        if not self._loaded_from_disk:
            self.load_verified_guides()

    def search(
        self,
        query: str,
        department: Optional[str] = None,
        limit: int = 8,
    ) -> List[dict]:
        """Pre-filter active chunks (and optional department) BEFORE BM25 scoring."""
        self.ensure_loaded()
        candidates = [
            ch
            for ch in self._chunks
            if ch.get("status") == "active"
            and (department is None or ch.get("department") == department)
        ]
        if not candidates:
            return []

        tokenized_corpus = [
            _tokenize(f"{c.get('section_title', '')} {c.get('chunk_text', '')}")
            for c in candidates
        ]
        query_tokens = _tokenize(query)
        if not query_tokens:
            return []

        bm25 = BM25Okapi(tokenized_corpus)
        scores = bm25.get_scores(query_tokens)

        scored: List[tuple[float, dict]] = []
        query_set = set(query_tokens)
        for idx, score in enumerate(scores):
            final_score = float(score)
            # BM25Okapi yields negative IDF when N <= 2 and a term appears in every doc;
            # fall back to normalized token-overlap count in small active corpora.
            if final_score <= 0:
                overlap = len(query_set.intersection(tokenized_corpus[idx]))
                if overlap > 0:
                    final_score = overlap / max(1, len(query_set))
            if final_score > 0:
                item = dict(candidates[idx])
                item["score"] = final_score
                scored.append((final_score, item))

        scored.sort(key=lambda x: x[0], reverse=True)
        return [item for _, item in scored[:limit]]


_global_bm25_store = BM25Store()


def get_bm25_store() -> BM25Store:
    return _global_bm25_store
