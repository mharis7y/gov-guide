-- GovGuide RAG: Supabase PostgreSQL + pgvector Schema
-- Aligned with Engineering & Architecture Specification Section 7 (100% Free-Tier, No Credit Card)

CREATE EXTENSION IF NOT EXISTS "pgcrypto";
CREATE EXTENSION IF NOT EXISTS vector;

-- 1. Departments Registry (Isolates knowledge per government department)
CREATE TABLE IF NOT EXISTS departments (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    slug TEXT UNIQUE NOT NULL CHECK (slug IN ('nadra', 'dgip_passport', 'vehicle_traffic', 'domicile')),
    display_name TEXT NOT NULL,
    jurisdiction TEXT NOT NULL,
    official_portal_url TEXT NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 2. Documents Registry (Version control, SHA-256 diffing, and supersession)
CREATE TABLE IF NOT EXISTS documents (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    department_id UUID NOT NULL REFERENCES departments(id) ON DELETE CASCADE,
    department_slug TEXT NOT NULL CHECK (department_slug IN ('nadra', 'dgip_passport', 'vehicle_traffic', 'domicile')),
    title TEXT NOT NULL,
    source_url TEXT NOT NULL,
    source_mode TEXT NOT NULL DEFAULT 'curated_md' CHECK (source_mode IN ('live_html', 'live_pdf', 'curated_md')),
    content_hash TEXT NOT NULL,
    version INT NOT NULL DEFAULT 1,
    status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'superseded')),
    effective_date DATE DEFAULT CURRENT_DATE,
    review_after DATE,
    last_verified_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    last_checked_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    live_hash TEXT,  -- hash of the live official page (see migration 002)
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_documents_dept_status ON documents (department_slug, status);
CREATE INDEX IF NOT EXISTS idx_documents_hash ON documents (content_hash);

-- 3. Vector Chunks Store (Supabase pgvector 768-dim Cosine, replaces Qdrant at $0)
CREATE TABLE IF NOT EXISTS document_chunks (
    chunk_id TEXT PRIMARY KEY,
    doc_id TEXT NOT NULL,
    department TEXT NOT NULL CHECK (department IN ('nadra', 'dgip_passport', 'vehicle_traffic', 'domicile')),
    service_type TEXT NOT NULL,
    jurisdiction TEXT NOT NULL,
    section_title TEXT NOT NULL,
    source_title TEXT NOT NULL,
    source_url TEXT NOT NULL,
    content_hash TEXT NOT NULL,
    version INT NOT NULL DEFAULT 1,
    status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'superseded')),
    effective_date TEXT,
    last_verified TEXT,
    volatility TEXT DEFAULT 'static_rule',
    chunk_text TEXT NOT NULL,
    conditional_docs JSONB NOT NULL DEFAULT '[]'::jsonb,
    embedding vector(768),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_document_chunks_dept_status ON document_chunks (department, status);
CREATE INDEX IF NOT EXISTS idx_document_chunks_doc_id ON document_chunks (doc_id);
CREATE INDEX IF NOT EXISTS idx_document_chunks_embedding ON document_chunks USING hnsw (embedding vector_cosine_ops);

-- RPC for pre-filtered dense vector search (mandatory status = 'active' before scoring)
CREATE OR REPLACE FUNCTION match_active_chunks(
    query_embedding vector(768),
    filter_department TEXT DEFAULT NULL,
    match_count INT DEFAULT 8,
    match_threshold FLOAT DEFAULT 0.35
)
RETURNS TABLE (
    chunk_id TEXT,
    doc_id TEXT,
    department TEXT,
    service_type TEXT,
    jurisdiction TEXT,
    section_title TEXT,
    source_title TEXT,
    source_url TEXT,
    content_hash TEXT,
    version INT,
    status TEXT,
    effective_date TEXT,
    last_verified TEXT,
    volatility TEXT,
    chunk_text TEXT,
    conditional_docs JSONB,
    score FLOAT
)
LANGUAGE sql STABLE
AS $$
    SELECT
        dc.chunk_id,
        dc.doc_id,
        dc.department,
        dc.service_type,
        dc.jurisdiction,
        dc.section_title,
        dc.source_title,
        dc.source_url,
        dc.content_hash,
        dc.version,
        dc.status,
        dc.effective_date,
        dc.last_verified,
        dc.volatility,
        dc.chunk_text,
        dc.conditional_docs,
        1 - (dc.embedding <=> query_embedding) AS score
    FROM document_chunks dc
    WHERE dc.status = 'active'
      AND dc.embedding IS NOT NULL
      AND (filter_department IS NULL OR dc.department = filter_department)
      AND (1 - (dc.embedding <=> query_embedding)) >= match_threshold
    ORDER BY dc.embedding <=> query_embedding
    LIMIT match_count;
$$;

-- 4. Query Cache (Eliminates duplicate LLM calls; invalidated per department on re-index)
CREATE TABLE IF NOT EXISTS query_cache (
    cache_key TEXT PRIMARY KEY,
    department_slug TEXT NOT NULL,
    normalized_query TEXT NOT NULL,
    response_json JSONB NOT NULL,
    provider_used TEXT NOT NULL DEFAULT 'groq',
    source_hash_bundle TEXT,
    hit_count INT NOT NULL DEFAULT 0,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    expires_at TIMESTAMPTZ NOT NULL DEFAULT (NOW() + INTERVAL '24 hours')
);

CREATE INDEX IF NOT EXISTS idx_query_cache_dept_exp ON query_cache (department_slug, expires_at);

-- 5. Citizen Search History (Persists checklist snapshots per session or user)
CREATE TABLE IF NOT EXISTS search_history (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID,
    session_id TEXT,
    department_slug TEXT,
    query_text TEXT NOT NULL,
    response_json JSONB NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_search_history_session ON search_history (session_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_search_history_user ON search_history (user_id, created_at DESC);

-- 6. Outdated Info Reports (Citizen flags & daily scraper drift alerts for Admin triage)
CREATE TABLE IF NOT EXISTS outdated_reports (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    document_id UUID REFERENCES documents(id) ON DELETE SET NULL,
    department_slug TEXT NOT NULL,
    query_text TEXT,
    reported_source_url TEXT,
    issue_type TEXT NOT NULL DEFAULT 'other' CHECK (issue_type IN ('fee_changed', 'docs_changed', 'broken_link', 'drift_detected', 'other')),
    user_note TEXT CHECK (char_length(user_note) <= 250),
    status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'resolved', 'dismissed')),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    resolved_at TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS idx_outdated_reports_status ON outdated_reports (status, created_at DESC);

-- 7. LLM Router Events (Monitors Groq -> Gemini -> OpenRouter failover health at $0 cost)
CREATE TABLE IF NOT EXISTS llm_events (
    id BIGSERIAL PRIMARY KEY,
    provider TEXT NOT NULL CHECK (provider IN ('groq', 'gemini', 'openrouter', 'fallback')),
    event_type TEXT NOT NULL CHECK (event_type IN ('success', '429_fallback', 'timeout', 'schema_error', 'error')),
    latency_ms INT NOT NULL DEFAULT 0,
    error_detail TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_llm_events_created ON llm_events (created_at DESC);

-- Seed the 4 MVP Government Departments
INSERT INTO departments (slug, display_name, jurisdiction, official_portal_url)
VALUES
    ('nadra', 'CNIC & NICOP Services (NADRA)', 'Federal (Pakistan)', 'https://www.nadra.gov.pk/identityDocument/cnic'),
    ('dgip_passport', 'Passport Services (DGIP)', 'Federal (Pakistan)', 'https://dgip.gov.pk/eServices/online-passport.php'),
    ('vehicle_traffic', 'Vehicle Registration & Tax (KP Excise)', 'Khyber Pakhtunkhwa', 'https://www.kpexcise.gov.pk/new/mvtax/'),
    ('domicile', 'Domicile Certificate (KP CFC & E-Domicile)', 'Khyber Pakhtunkhwa', 'https://pmru.kp.gov.pk/e-domicile.php')
ON CONFLICT (slug) DO NOTHING;
