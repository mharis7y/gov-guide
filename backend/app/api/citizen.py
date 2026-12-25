from __future__ import annotations

import logging
import uuid
from datetime import datetime, timezone
from typing import Optional

from fastapi import APIRouter, Depends, HTTPException, Query, Request, status

from app.core.auth import AuthenticatedUser, get_optional_user
from app.core.cache import (
    build_cache_key,
    get_cached_response,
    get_corpus_version_hash,
    normalize_query,
    set_cached_response,
)
from app.core.config import (
    DEPARTMENT_META,
    DEPARTMENT_TO_FRONTEND,
    get_settings,
    normalize_department,
)
from app.core.guardrails import limiter, scan_for_pii, verify_citations
from app.core.llm_router import render_markdown_answer, synthesize_with_fallback
from app.core.schemas import (
    Citation,
    HistoryResponse,
    OfficialSourceOut,
    QueryRequest,
    QueryResponse,
    ReportOutdatedRequest,
    ReportOutdatedResponse,
    SearchHistoryItem,
    SourcesResponse,
)
from app.db.supabase_client import get_supabase_client
from app.retrieval.hybrid_retriever import retrieve_active_chunks

logger = logging.getLogger(__name__)
router = APIRouter(prefix="/api", tags=["citizen"])
settings = get_settings()


def _save_search_history(
    *,
    user_id: Optional[str],
    session_id: Optional[str],
    department_slug: Optional[str],
    query_text: str,
    response_dict: dict,
) -> None:
    sb = get_supabase_client()
    if sb is None or (not user_id and not session_id):
        return
    try:
        sb.table("search_history").insert(
            {
                "user_id": user_id,
                "session_id": session_id,
                "department_slug": department_slug,
                "query_text": query_text,
                "response_json": response_dict,
            }
        ).execute()
    except Exception as exc:
        logger.debug("Failed to persist search_history: %s", exc)


async def _handle_citizen_query(
    body: QueryRequest,
    user: Optional[AuthenticatedUser],
) -> QueryResponse:
    # 1. Dual-layer PII guardrail (never log matched PII)
    blocked, reason = scan_for_pii(body.query)
    if blocked:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=reason)

    dept = normalize_department(body.department or body.service_category)
    norm_q = normalize_query(body.query)
    corpus_hash = get_corpus_version_hash(dept)
    cache_key = build_cache_key(norm_q, dept, corpus_hash)

    # 2. Normalized cache check first (0 LLM tokens)
    cached_payload = get_cached_response(cache_key)
    if cached_payload is not None:
        resp = QueryResponse.model_validate(cached_payload)
        _save_search_history(
            user_id=user.user_id if user else None,
            session_id=body.session_id,
            department_slug=dept,
            query_text=body.query,
            response_dict=resp.model_dump(),
        )
        return resp

    # 3. Pre-filtered hybrid retrieval (status == 'active')
    chunks = await retrieve_active_chunks(query=body.query, department=dept, limit=5)

    if not chunks:
        portal_citations = [
            Citation(title=meta["display_name"], url=meta["official_portal_url"])
            for slug, meta in DEPARTMENT_META.items()
            if dept is None or slug == dept
        ]
        not_found = QueryResponse(
            found=False,
            department=dept,
            service_category=DEPARTMENT_TO_FRONTEND.get(dept) if dept else None,
            jurisdiction=DEPARTMENT_META[dept]["jurisdiction"] if dept else "Pakistan & KP",
            summary=(
                "No verified official procedure matched your query in the active GovGuide corpus. "
                "Please check the official government portals below."
            ),
            citations=portal_citations,
            last_verified=datetime.now(timezone.utc).strftime("%Y-%m-%d"),
            cached=False,
            provider_used="none",
        )
        return not_found

    top_chunk = chunks[0]
    resolved_dept = dept or top_chunk.get("department", "nadra")
    resolved_meta = DEPARTMENT_META.get(resolved_dept, DEPARTMENT_META["nadra"])
    last_verified = str(top_chunk.get("last_verified") or datetime.now(timezone.utc).strftime("%Y-%m-%d"))

    # 4. Multi-provider LLM Router (Groq -> Gemini -> Excerpt Fallback)
    synthesis, provider_used = await synthesize_with_fallback(body.query, chunks)

    if not synthesis.answerable:
        portal_citations = [
            Citation(title=meta["display_name"], url=meta["official_portal_url"])
            for slug, meta in DEPARTMENT_META.items()
            if dept is None or slug == dept
        ]
        return QueryResponse(
            found=False,
            department=dept,
            service_category=DEPARTMENT_TO_FRONTEND.get(dept) if dept else None,
            jurisdiction=DEPARTMENT_META[dept]["jurisdiction"] if dept else "Pakistan & KP",
            summary=synthesis.summary
            or (
                "Your question is outside the verified Pakistani government procedures covered by GovGuide "
                "(NADRA CNIC, DGIP Passport, KP Vehicle & Tax, and KP Domicile). Please check the official portals below."
            ),
            citations=portal_citations,
            last_verified=last_verified,
            cached=False,
            provider_used=provider_used,
        )

    # 5. Stage 4 Citation Verification Gate
    verified_citations = verify_citations(synthesis.citations, chunks)
    markdown_answer = render_markdown_answer(synthesis, verified_citations, last_verified)

    response = QueryResponse(
        found=True,
        department=resolved_dept,
        service_category=DEPARTMENT_TO_FRONTEND.get(resolved_dept, "cnic"),
        jurisdiction=top_chunk.get("jurisdiction") or resolved_meta["jurisdiction"],
        eligibility=synthesis.eligibility,
        summary=synthesis.summary,
        steps=synthesis.steps or [f"{s.stage_title}: {s.action}" for s in synthesis.step_details],
        step_details=synthesis.step_details,
        required_documents=synthesis.required_documents,
        conditional_docs=synthesis.conditional_docs,
        fees_note=synthesis.fees_note,
        online_process=synthesis.online_process,
        related_faqs=synthesis.related_faqs,
        citations=verified_citations,
        last_verified=last_verified,
        cached=False,
        provider_used=provider_used,
        document_id=str(top_chunk.get("doc_id") or ""),
        markdown_answer=markdown_answer,
    )

    resp_dict = response.model_dump()
    if provider_used != "fallback":
        set_cached_response(
            cache_key=cache_key,
            department_slug=dept,
            normalized_query=norm_q,
            response_json=resp_dict,
            provider_used=provider_used,
            corpus_version_hash=corpus_hash,
        )

    _save_search_history(
        user_id=user.user_id if user else None,
        session_id=body.session_id,
        department_slug=resolved_dept,
        query_text=body.query,
        response_dict=resp_dict,
    )
    return response


@router.post("/query", response_model=QueryResponse)
@limiter.limit(settings.rate_limit_query)
async def query_govguide(
    request: Request,
    body: QueryRequest,
    user: Optional[AuthenticatedUser] = Depends(get_optional_user),
) -> QueryResponse:
    return await _handle_citizen_query(body, user)


@router.post("/ask", response_model=QueryResponse)
@limiter.limit(settings.rate_limit_query)
async def ask_govguide_alias(
    request: Request,
    body: QueryRequest,
    user: Optional[AuthenticatedUser] = Depends(get_optional_user),
) -> QueryResponse:
    """Compatibility alias for frontend /api/ask calls."""
    return await _handle_citizen_query(body, user)


@router.get("/history", response_model=HistoryResponse)
async def get_search_history(
    session_id: Optional[str] = Query(default=None),
    limit: int = Query(default=20, ge=1, le=50),
    offset: int = Query(default=0, ge=0),
    user: Optional[AuthenticatedUser] = Depends(get_optional_user),
) -> HistoryResponse:
    sb = get_supabase_client()
    if sb is None or (not user and not session_id):
        return HistoryResponse(items=[], total=0)

    try:
        query = sb.table("search_history").select(
            "id, department_slug, query_text, response_json, created_at", count="exact"
        )
        if user:
            query = query.eq("user_id", user.user_id)
        else:
            query = query.eq("session_id", session_id)

        res = query.order("created_at", desc=True).range(offset, offset + limit - 1).execute()
        items = [
            SearchHistoryItem(
                id=str(r["id"]),
                department_slug=r.get("department_slug"),
                query_text=r["query_text"],
                response_json=r["response_json"],
                created_at=str(r["created_at"]),
            )
            for r in (res.data or [])
        ]
        return HistoryResponse(items=items, total=res.count or len(items))
    except Exception as exc:
        logger.warning("Failed to fetch search_history: %s", exc)
        return HistoryResponse(items=[], total=0)


async def _handle_report(body: ReportOutdatedRequest) -> ReportOutdatedResponse:
    for text_field in (body.query_text, body.user_note or ""):
        blocked, reason = scan_for_pii(text_field)
        if blocked:
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=reason)

    dept = normalize_department(body.department or body.service_category) or "nadra"
    sb = get_supabase_client()
    report_id = str(uuid.uuid4())

    if sb is not None:
        try:
            res = (
                sb.table("outdated_reports")
                .insert(
                    {
                        "department_slug": dept,
                        "query_text": body.query_text,
                        "reported_source_url": body.reported_source_url,
                        "issue_type": body.issue_type,
                        "user_note": body.user_note,
                        "status": "open",
                    }
                )
                .execute()
            )
            if res.data:
                report_id = str(res.data[0]["id"])
        except Exception as exc:
            logger.warning("Failed to insert outdated_report: %s", exc)

    return ReportOutdatedResponse(report_id=report_id, status="received")


@router.post("/report-outdated", response_model=ReportOutdatedResponse, status_code=201)
@limiter.limit(settings.rate_limit_report)
async def report_outdated(request: Request, body: ReportOutdatedRequest) -> ReportOutdatedResponse:
    return await _handle_report(body)


@router.post("/reports", response_model=ReportOutdatedResponse, status_code=201)
@limiter.limit(settings.rate_limit_report)
async def report_outdated_alias(
    request: Request, body: ReportOutdatedRequest
) -> ReportOutdatedResponse:
    """Compatibility alias for frontend /api/reports calls."""
    return await _handle_report(body)


@router.get("/sources", response_model=SourcesResponse)
async def list_official_sources() -> SourcesResponse:
    sb = get_supabase_client()
    if sb is not None:
        try:
            res = sb.table("documents").select("*").eq("status", "active").execute()
            if res.data:
                sources = []
                for row in res.data:
                    dept = row["department_slug"]
                    meta = DEPARTMENT_META.get(dept, {})
                    sources.append(
                        OfficialSourceOut(
                            service_category=DEPARTMENT_TO_FRONTEND.get(dept, "cnic"),
                            department=dept,
                            jurisdiction=meta.get("jurisdiction", "Pakistan"),
                            title=row["title"],
                            url=row["source_url"],
                            last_verified_at=str(row["last_verified_at"])[:10],
                            status="active",
                        )
                    )
                return SourcesResponse(sources=sources)
        except Exception as exc:
            logger.warning("Supabase /sources query failed, falling back to registry: %s", exc)

    today = datetime.now(timezone.utc).strftime("%Y-%m-%d")
    fallback_sources = [
        OfficialSourceOut(
            service_category=DEPARTMENT_TO_FRONTEND[slug],
            department=slug,
            jurisdiction=meta["jurisdiction"],
            title=meta["display_name"],
            url=meta["official_portal_url"],
            last_verified_at=today,
            status="active",
        )
        for slug, meta in DEPARTMENT_META.items()
    ]
    return SourcesResponse(sources=fallback_sources)
