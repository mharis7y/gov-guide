from __future__ import annotations

from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from slowapi import _rate_limit_exceeded_handler
from slowapi.errors import RateLimitExceeded

from app.api import admin, citizen, health
from app.core.config import get_settings
from app.core.guardrails import limiter
from app.retrieval.bm25_index import get_bm25_store


@asynccontextmanager
async def lifespan(_app: FastAPI):
    # Preload curated BM25 lexical index in memory on startup (<10 MB RAM)
    get_bm25_store().ensure_loaded()
    yield


settings = get_settings()

app = FastAPI(
    title="GovGuide RAG API",
    version="1.0.0",
    description=(
        "Zero-cost, source-verified hybrid RAG API for Pakistani citizen government services "
        "(NADRA, DGIP Passport, KP Vehicle & Tax, KP Domicile)."
    ),
    lifespan=lifespan,
)

app.state.limiter = limiter
app.add_exception_handler(RateLimitExceeded, _rate_limit_exceeded_handler)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins_list,
    allow_origin_regex=r"https://.*\.onrender\.com",
    allow_credentials=True,
    allow_methods=["GET", "POST", "PATCH", "OPTIONS"],
    allow_headers=["Authorization", "Content-Type"],
)

app.include_router(health.router)
app.include_router(citizen.router)
app.include_router(admin.login_router)
app.include_router(admin.router)


@app.api_route("/", methods=["GET", "HEAD"], tags=["health"])
async def root_status() -> dict:
    return {"service": "GovGuide RAG API", "status": "ok", "health": "/api/health"}
