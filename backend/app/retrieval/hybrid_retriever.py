from __future__ import annotations

from typing import Dict, List, Optional

from app.retrieval.bm25_index import BM25Store, get_bm25_store
from app.retrieval.pgvector_store import search_pgvector


def reciprocal_rank_fusion(
    dense_hits: List[dict],
    bm25_hits: List[dict],
    k: int = 60,
    limit: int = 5,
) -> List[dict]:
    """Merge Qdrant dense results and BM25 lexical results using RRF."""
    scores: Dict[str, float] = {}
    docs_by_id: Dict[str, dict] = {}

    for rank, doc in enumerate(dense_hits, start=1):
        if doc.get("status") != "active":
            continue
        cid = str(doc.get("chunk_id") or f"dense-{rank}")
        scores[cid] = scores.get(cid, 0.0) + (1.0 / (k + rank))
        docs_by_id[cid] = doc

    for rank, doc in enumerate(bm25_hits, start=1):
        if doc.get("status") != "active":
            continue
        cid = str(doc.get("chunk_id") or f"bm25-{rank}")
        scores[cid] = scores.get(cid, 0.0) + (1.0 / (k + rank))
        if cid not in docs_by_id:
            docs_by_id[cid] = doc

    ranked_ids = sorted(scores.keys(), key=lambda x: scores[x], reverse=True)
    results: List[dict] = []
    for cid in ranked_ids[:limit]:
        item = dict(docs_by_id[cid])
        item["rrf_score"] = round(scores[cid], 6)
        results.append(item)
    return results


async def retrieve_active_chunks(
    query: str,
    department: Optional[str] = None,
    limit: int = 5,
    bm25_store: Optional[BM25Store] = None,
) -> List[dict]:
    """
    Stage 2 Pre-Filtered Hybrid Retrieval:
    Enforces status == 'active' (and optional department) across Qdrant + BM25,
    then fuses via Reciprocal Rank Fusion (RRF).
    """
    store = bm25_store or get_bm25_store()
    bm25_hits = store.search(query=query, department=department, limit=8)
    dense_hits = await search_pgvector(query=query, department=department, limit=8)

    merged = reciprocal_rank_fusion(dense_hits=dense_hits, bm25_hits=bm25_hits, limit=limit)
    # Final hard guardrail: never return superseded chunks
    return [c for c in merged if c.get("status") == "active"]
