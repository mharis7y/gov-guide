from __future__ import annotations

import logging
from typing import List, Optional

import httpx

from app.core.config import get_settings
from app.db.supabase_client import get_supabase_client
from app.ingestion.chunker import GuideChunk

logger = logging.getLogger(__name__)


EMBED_DIMS = 768


def _normalize(vec: List[float]) -> List[float]:
    """Scale a vector to length 1. Google says gemini-embedding-001 needs this for sizes under 3072
    (gemini-embedding-2 already does it). Cosine search does not need it, but dot-product search does."""
    norm = sum(x * x for x in vec) ** 0.5
    return [x / norm for x in vec] if norm else vec


def _gemini_payload(model: str, text: str, task_type: str, title: Optional[str]) -> dict:
    """Build the Gemini embedContent body.

    gemini-embedding-2 has no taskType field: the task goes into the text as a prefix, and the
    output size must be set to 768 (the default is 3072, which does not fit vector(768)).
    gemini-embedding-001 uses taskType (RETRIEVAL_DOCUMENT / RETRIEVAL_QUERY) and plain text.
    """
    body: dict = {"model": f"models/{model}", "outputDimensionality": EMBED_DIMS}
    if "embedding-2" in model:
        if task_type == "RETRIEVAL_DOCUMENT":
            text = f"title: {title or 'none'} | text: {text}"
        else:
            text = f"task: search result | query: {text}"
    else:
        body["taskType"] = task_type
    body["content"] = {"parts": [{"text": text}]}
    return body


async def embed_text(
    text: str, task_type: str = "RETRIEVAL_QUERY", title: Optional[str] = None
) -> Optional[List[float]]:
    """
    Embed text (0 MB local RAM):
    1. Google Gemini embedding API (768-dim)
    2. OpenRouter fallback, ONLY if settings.openrouter_embedding_fallback is True
       (vectors from a different model cannot be compared with Gemini vectors)
    3. None -> caller gracefully uses BM25 lexical search
    """
    settings = get_settings()

    if settings.gemini_api_key:
        url = (
            f"https://generativelanguage.googleapis.com/v1beta/models/"
            f"{settings.gemini_embedding_model}:embedContent"
        )
        headers = {"Content-Type": "application/json", "x-goog-api-key": settings.gemini_api_key}
        body = _gemini_payload(settings.gemini_embedding_model, text, task_type, title)
        try:
            async with httpx.AsyncClient(timeout=10.0) as client:
                resp = await client.post(url, headers=headers, json=body)
                resp.raise_for_status()
                vec = resp.json()["embedding"]["values"]
                if len(vec) == EMBED_DIMS:
                    return vec if "embedding-2" in settings.gemini_embedding_model else _normalize(vec)
                logger.warning("Gemini embedding has %d dims, expected %d", len(vec), EMBED_DIMS)
        except Exception as exc:
            logger.warning("Gemini embedding failed: %s", exc)

    if settings.openrouter_api_key and settings.openrouter_embedding_fallback:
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
                        "dimensions": EMBED_DIMS,
                    },
                )
                resp.raise_for_status()
                vec = resp.json()["data"][0]["embedding"]
                if len(vec) == EMBED_DIMS:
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
        vector = await embed_text(
            chunk.chunk_text, task_type="RETRIEVAL_DOCUMENT", title=chunk.source_title
        )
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
    score_threshold: float = 0.60,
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
