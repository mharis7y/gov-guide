from __future__ import annotations

import logging
from typing import List, Optional

import httpx

from app.core.config import get_settings
from app.db.supabase_client import get_supabase_client
from app.ingestion.chunker import GuideChunk

logger = logging.getLogger(__name__)


async def embed_text(text: str, task_type: str = "RETRIEVAL_QUERY") -> Optional[List[float]]:
    """
    Embed text with multi-provider fallback (0 MB local RAM):
    1. Google Gemini embedding API (768-dim)
    2. OpenRouter embeddings fallback (768-dim)
    3. None -> caller gracefully uses BM25 lexical search
    """
    settings = get_settings()

    if settings.gemini_api_key:
        url = (
            f"https://generativelanguage.googleapis.com/v1beta/models/"
            f"{settings.gemini_embedding_model}:embedContent"
        )
        headers = {"Content-Type": "application/json", "x-goog-api-key": settings.gemini_api_key}
        body = {
            "model": f"models/{settings.gemini_embedding_model}",
            "content": {"parts": [{"text": text}]},
            "taskType": task_type,
            "outputDimensionality": 768,
        }
        try:
            async with httpx.AsyncClient(timeout=10.0) as client:
                resp = await client.post(url, headers=headers, json=body)
                resp.raise_for_status()
                return resp.json()["embedding"]["values"]
        except Exception as exc:
            logger.warning("Gemini embedding failed, trying OpenRouter fallback: %s", exc)

    if settings.openrouter_api_key:
        try:
            async with httpx.AsyncClient(timeout=10.0) as client:
                resp = await client.post(
                    "https://openrouter.ai/api/v1/embeddings",
                    headers={
                        "Authorization": f"Bearer {settings.openrouter_api_key}",
                        "Content-Type": "application/json",
                    },
                    json={
                        "model": settings.openrouter_embedding_model,
                        "input": text,
                        "dimensions": 768,
                    },
                )
                resp.raise_for_status()
                vec = resp.json()["data"][0]["embedding"]
                if len(vec) == 768:
                    return vec
        except Exception as exc:
            logger.warning("OpenRouter embedding fallback failed: %s", exc)

    return None


async def upsert_chunks_pgvector(chunks: List[GuideChunk]) -> int:
    """Embed and upsert active chunks into Supabase document_chunks (pgvector)."""
    sb = get_supabase_client()
    if sb is None or not chunks:
        return 0

    rows = []
    for chunk in chunks:
        vector = await embed_text(chunk.chunk_text, task_type="RETRIEVAL_DOCUMENT")
        payload = chunk.to_payload()
        rows.append(
            {
                "chunk_id": payload["chunk_id"],
                "doc_id": payload["doc_id"],
                "department": payload["department"],
                "service_type": payload["service_type"],
                "jurisdiction": payload["jurisdiction"],
                "section_title": payload["section_title"],
                "source_title": payload["source_title"],
                "source_url": payload["source_url"],
                "content_hash": payload["content_hash"],
                "version": payload["version"],
                "status": payload["status"],
                "effective_date": payload["effective_date"],
                "last_verified": payload["last_verified"],
                "volatility": payload["volatility"],
                "chunk_text": payload["chunk_text"],
                "conditional_docs": payload["conditional_docs"],
                "embedding": vector,
            }
        )

    try:
        sb.table("document_chunks").upsert(rows, on_conflict="chunk_id").execute()
        return len(rows)
    except Exception as exc:
        logger.warning("pgvector upsert failed: %s", exc)
        return 0


def supersede_department_pgvector(department: str, exclude_doc_id: Optional[str] = None) -> None:
    """Mark prior active chunks in Supabase document_chunks as status='superseded'."""
    sb = get_supabase_client()
    if sb is None:
        return
    try:
        query = (
            sb.table("document_chunks")
            .update({"status": "superseded"})
            .eq("department", department)
            .eq("status", "active")
        )
        if exclude_doc_id:
            query = query.neq("doc_id", exclude_doc_id)
        query.execute()
    except Exception as exc:
        logger.warning("pgvector supersession failed for %s: %s", department, exc)


async def search_pgvector(
    query: str,
    department: Optional[str] = None,
    limit: int = 8,
    score_threshold: float = 0.35,
) -> List[dict]:
    """Pre-filtered dense vector search via Supabase pgvector RPC match_active_chunks."""
    sb = get_supabase_client()
    if sb is None:
        return []
    vector = await embed_text(query, task_type="RETRIEVAL_QUERY")
    if vector is None:
        return []

    try:
        res = sb.rpc(
            "match_active_chunks",
            {
                "query_embedding": vector,
                "filter_department": department,
                "match_count": limit,
                "match_threshold": score_threshold,
            },
        ).execute()
        hits = []
        for row in res.data or []:
            if row.get("status") != "active":
                continue
            hits.append(dict(row))
        return hits
    except Exception as exc:
        logger.warning("pgvector search failed: %s", exc)
        return []
