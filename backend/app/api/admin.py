from __future__ import annotations

import hmac
import logging
import time
import uuid
from datetime import datetime, timedelta, timezone
from typing import Optional

import httpx
import jwt
from fastapi import APIRouter, Depends, File, Form, HTTPException, UploadFile, status
from pydantic import BaseModel

from app.core.auth import AuthenticatedUser, require_admin
from app.core.cache import invalidate_department_cache
from app.core.config import DEPARTMENT_META, get_settings, normalize_department
from app.core.schemas import AdminReportPatchRequest, AdminTextUploadRequest
from app.db.supabase_client import get_supabase_client
from app.ingestion.chunker import chunk_document
from app.ingestion.parser import compute_sha256, parse_frontmatter_markdown, parse_pdf_bytes
from app.retrieval.bm25_index import get_bm25_store
from app.retrieval.pgvector_store import supersede_department_pgvector, upsert_chunks_pgvector

logger = logging.getLogger(__name__)
login_router = APIRouter(prefix="/api/admin", tags=["admin-auth"])
router = APIRouter(
    prefix="/api/admin",
    tags=["admin"],
    dependencies=[Depends(require_admin)],
)


class AdminLoginRequest(BaseModel):
    username: str
    password: str


@login_router.post("/login")
async def admin_fixed_login(body: AdminLoginRequest) -> dict:
    """Fixed Admin username/password login (no Google OAuth, no public sign-up)."""
    settings = get_settings()
    valid_user = hmac.compare_digest(
        body.username.strip().lower(), settings.admin_username.strip().lower()
    )
    valid_pass = hmac.compare_digest(body.password, settings.admin_password)
    if not (valid_user and valid_pass):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid admin username or password.",
        )

    now = datetime.now(timezone.utc)
    payload = {
        "sub": "admin",
        "email": settings.admin_username,
        "aud": "govguide-admin",
        "app_metadata": {"role": "admin"},
        "iat": int(now.timestamp()),
        "exp": int((now + timedelta(hours=12)).timestamp()),
    }
    token = jwt.encode(payload, settings.effective_admin_jwt_secret, algorithm="HS256")
    return {
        "access_token": token,
        "token_type": "bearer",
        "email": settings.admin_username,
        "role": "admin",
    }


def _validate_dept(slug: str) -> str:
    dept = normalize_department(slug)
    if not dept or dept not in DEPARTMENT_META:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Unknown department '{slug}'. Must be one of: {list(DEPARTMENT_META.keys())}",
        )
    return dept


@router.get("/departments/{slug}/docs")
async def list_department_docs(
    slug: str,
    admin: AuthenticatedUser = Depends(require_admin),
) -> dict:
    dept = _validate_dept(slug)
    sb = get_supabase_client()
    if sb is None:
        return {"department": dept, "documents": []}

    res = (
        sb.table("documents")
        .select("*")
        .eq("department_slug", dept)
        .order("version", desc=True)
        .execute()
    )
    return {"department": dept, "documents": res.data or []}


@router.post("/departments/{slug}/upload", status_code=201)
async def upload_department_guide(
    slug: str,
    title: Optional[str] = Form(default=None),
    source_url: Optional[str] = Form(default=None),
    content: Optional[str] = Form(default=None),
    file: Optional[UploadFile] = File(default=None),
    admin: AuthenticatedUser = Depends(require_admin),
) -> dict:
    """
    Upload a new PDF/Markdown/text guide for a single department.
    Computes SHA-256, marks previous version status='superseded' in Postgres, Qdrant & BM25,
    re-indexes only the changed department, and invalidates department query_cache.
    """
    dept = _validate_dept(slug)
    meta = DEPARTMENT_META[dept]
    resolved_url = source_url or meta["official_portal_url"]
    source_mode = "curated_md"

    if file is not None:
        raw_bytes = await file.read()
        filename = (file.filename or "").lower()
        if filename.endswith(".pdf"):
            parsed = parse_pdf_bytes(raw_bytes, resolved_url, title=title or file.filename)
            text_body = parsed.text
            doc_title = title or parsed.title
            content_hash = parsed.content_hash
            source_mode = "live_pdf"
        else:
            raw_text = raw_bytes.decode("utf-8", errors="replace")
            parsed = parse_frontmatter_markdown(raw_text, default_url=resolved_url)
            text_body = parsed.text
            doc_title = title or parsed.title
            content_hash = parsed.content_hash
    elif content:
        parsed = parse_frontmatter_markdown(content, default_url=resolved_url)
        text_body = parsed.text
        doc_title = title or parsed.title
        content_hash = parsed.content_hash
    else:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Provide either a PDF/Markdown file or text content.",
        )

    doc_id = str(uuid.uuid4())
    next_version = 1
    sb = get_supabase_client()
    today_str = datetime.now(timezone.utc).strftime("%Y-%m-%d")

    if sb is not None:
        dept_row = sb.table("departments").select("id").eq("slug", dept).limit(1).execute()
        if not dept_row.data:
            raise HTTPException(status_code=500, detail="Department row missing in Supabase.")
        dept_id = dept_row.data[0]["id"]

        existing = (
            sb.table("documents")
            .select("version")
            .eq("department_slug", dept)
            .order("version", desc=True)
            .limit(1)
            .execute()
        )
        if existing.data:
            next_version = int(existing.data[0]["version"]) + 1

        # Supersede prior active versions in Postgres
        sb.table("documents").update({"status": "superseded"}).eq(
            "department_slug", dept
        ).eq("status", "active").execute()

        inserted = (
            sb.table("documents")
            .insert(
                {
                    "id": doc_id,
                    "department_id": dept_id,
                    "department_slug": dept,
                    "title": doc_title,
                    "source_url": resolved_url,
                    "source_mode": source_mode,
                    "content_hash": content_hash,
                    "version": next_version,
                    "status": "active",
                }
            )
            .execute()
        )
        if inserted.data:
            doc_id = str(inserted.data[0]["id"])

    # Chunk & re-index in Qdrant + BM25, superseding previous versions
    chunks = chunk_document(
        doc_id=doc_id,
        department=dept,
        service_type=dept,
        jurisdiction=meta["jurisdiction"],
        source_title=doc_title,
        source_url=resolved_url,
        content_hash=content_hash,
        text=text_body,
        version=next_version,
        status="active",
        effective_date=today_str,
        last_verified=today_str,
    )

    supersede_department_pgvector(dept, exclude_doc_id=doc_id)
    pg_count = await upsert_chunks_pgvector(chunks)

    bm25 = get_bm25_store()
    bm25.supersede_department(dept, exclude_doc_id=doc_id)
    bm25.add_chunks(chunks)

    invalidate_department_cache(dept)

    return {
        "status": "indexed",
        "department": dept,
        "document_id": doc_id,
        "version": next_version,
        "content_hash": content_hash,
        "chunks_created": len(chunks),
        "pgvector_upserted": pg_count,
    }


@router.post("/departments/{slug}/re-index")
async def reindex_department(
    slug: str,
    body: Optional[AdminTextUploadRequest] = None,
    admin: AuthenticatedUser = Depends(require_admin),
) -> dict:
    dept = _validate_dept(slug)
    invalidate_department_cache(dept)
    if body is not None:
        content_hash = compute_sha256(body.content)
        doc_id = str(uuid.uuid4())
        meta = DEPARTMENT_META[dept]
        today_str = datetime.now(timezone.utc).strftime("%Y-%m-%d")
        chunks = chunk_document(
            doc_id=doc_id,
            department=dept,
            service_type=dept,
            jurisdiction=meta["jurisdiction"],
            source_title=body.title,
            source_url=body.source_url,
            content_hash=content_hash,
            text=body.content,
            version=1,
            status="active",
            effective_date=body.effective_date or today_str,
            last_verified=today_str,
        )
        supersede_department_pgvector(dept, exclude_doc_id=doc_id)
        pg_count = await upsert_chunks_pgvector(chunks)
        bm25 = get_bm25_store()
        bm25.supersede_department(dept, exclude_doc_id=doc_id)
        bm25.add_chunks(chunks)
        return {
            "status": "reindexed",
            "department": dept,
            "chunks_created": len(chunks),
            "pgvector_upserted": pg_count,
        }

    return {"status": "cache_cleared", "department": dept}


@router.get("/reports")
async def list_reports(
    status_filter: Optional[str] = None,
    admin: AuthenticatedUser = Depends(require_admin),
) -> dict:
    sb = get_supabase_client()
    if sb is None:
        return {"reports": []}
    query = sb.table("outdated_reports").select("*").order("created_at", desc=True)
    if status_filter:
        query = query.eq("status", status_filter)
    res = query.execute()
    return {"reports": res.data or []}


@router.patch("/reports/{report_id}")
async def update_report_status(
    report_id: str,
    body: AdminReportPatchRequest,
    admin: AuthenticatedUser = Depends(require_admin),
) -> dict:
    sb = get_supabase_client()
    if sb is None:
        raise HTTPException(status_code=503, detail="Supabase unavailable.")
    update_data = {"status": body.status}
    if body.status in ("resolved", "dismissed"):
        update_data["resolved_at"] = datetime.now(timezone.utc).isoformat()
    res = sb.table("outdated_reports").update(update_data).eq("id", report_id).execute()
    if not res.data:
        raise HTTPException(status_code=404, detail="Report not found.")
    return {"report": res.data[0]}


@router.get("/stats")
async def get_admin_stats(
    admin: AuthenticatedUser = Depends(require_admin),
) -> dict:
    """Return overview counts, DB/pgvector health, storage estimates, and Vercel hook status."""
    settings = get_settings()
    sb = get_supabase_client()
    if sb is None:
        return {
            "active_docs": 0,
            "superseded_docs": 0,
            "open_reports": 0,
            "cached_queries": 0,
            "llm_events": {"groq": 0, "gemini": 0, "openrouter": 0, "fallback": 0},
            "health": {
                "database": "down",
                "pgvector": "down",
                "latency_ms": 0,
                "active_chunks": 0,
                "total_chunks": 0,
                "history_rows": 0,
                "estimated_mb": 0.0,
                "free_tier_limit_mb": 500,
                "vercel_hook_configured": bool(settings.vercel_deploy_hook_url),
            },
        }

    t0 = time.perf_counter()
    active_res = sb.table("documents").select("id", count="exact").eq("status", "active").execute()
    db_latency_ms = int((time.perf_counter() - t0) * 1000)

    sup_res = sb.table("documents").select("id", count="exact").eq("status", "superseded").execute()
    rep_res = sb.table("outdated_reports").select("id", count="exact").eq("status", "open").execute()
    cache_res = sb.table("query_cache").select("cache_key", count="exact").execute()
    hist_res = sb.table("search_history").select("id", count="exact").execute()
    active_chunks_res = sb.table("document_chunks").select("chunk_id", count="exact").eq("status", "active").execute()
    total_chunks_res = sb.table("document_chunks").select("chunk_id", count="exact").execute()
    llm_res = sb.table("llm_events").select("provider").order("created_at", desc=True).limit(200).execute()

    provider_counts = {"groq": 0, "gemini": 0, "openrouter": 0, "fallback": 0}
    for row in llm_res.data or []:
        p = row.get("provider")
        if p in provider_counts:
            provider_counts[p] += 1

    total_chunks = total_chunks_res.count or 0
    active_chunks = active_chunks_res.count or 0
    cached_queries = cache_res.count or 0
    history_rows = hist_res.count or 0
    # Rough footprint estimate (vector(768) ~ 3.5 KB/chunk + metadata/cache rows)
    estimated_mb = round((total_chunks * 0.006) + ((cached_queries + history_rows) * 0.004) + 0.5, 2)

    return {
        "active_docs": active_res.count or 0,
        "superseded_docs": sup_res.count or 0,
        "open_reports": rep_res.count or 0,
        "cached_queries": cached_queries,
        "llm_events": provider_counts,
        "health": {
            "database": "up",
            "pgvector": "up",
            "latency_ms": db_latency_ms,
            "active_chunks": active_chunks,
            "total_chunks": total_chunks,
            "history_rows": history_rows,
            "estimated_mb": estimated_mb,
            "free_tier_limit_mb": 500,
            "vercel_hook_configured": bool(settings.vercel_deploy_hook_url),
        },
    }


@router.post("/deploy-vercel")
async def trigger_vercel_deploy(
    admin: AuthenticatedUser = Depends(require_admin),
) -> dict:
    """Trigger a Vercel frontend redeployment via configured Deploy Hook URL."""
    settings = get_settings()
    hook_url = settings.vercel_deploy_hook_url.strip()
    if not hook_url:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="VERCEL_DEPLOY_HOOK_URL is not configured in backend/.env.",
        )

    try:
        async with httpx.AsyncClient(timeout=10.0) as client:
            resp = await client.post(hook_url)
            resp.raise_for_status()
            data = resp.json() if resp.content else {}
        return {
            "status": "triggered",
            "job": data.get("job", {}),
        }
    except Exception as exc:
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail=f"Failed to trigger Vercel deploy hook: {exc}",
        )
