# GovGuide RAG — Citizen Government Services Assistant

A zero-cost ($0/month), source-verified hybrid RAG web application helping Pakistani citizens complete essential government paperwork accurately on their first visit. Every answer is grounded strictly in active official government guides and includes step-by-step instructions, conditional document checklists (`Priority 1` + `OR Fallback`), clickable official portal citations, a visible **Last Verified** date, and one-click **Outdated Info Reporting**.

---

## Core Services & Jurisdictions

| Department Slug | Service Domain | Authority | Jurisdiction | Official Portal |
| :--- | :--- | :--- | :--- | :--- |
| `nadra` | **CNIC & NICOP Services** | NADRA | Federal (Pakistan) | [nadra.gov.pk](https://www.nadra.gov.pk/identityDocument/cnic) |
| `dgip_passport` | **Passport & Online Renewal** | DGIP | Federal (Pakistan) | [dgip.gov.pk](https://dgip.gov.pk/eServices/online-passport.php) |
| `vehicle_traffic` | **Vehicle Registration & Token Tax** | KP Excise & Taxation | Khyber Pakhtunkhwa | [kpexcise.gov.pk](https://www.kpexcise.gov.pk/new/mvtax/) |
| `domicile` | **Domicile & E-Domicile** | DC Office / KP CFC | Khyber Pakhtunkhwa | [pmru.kp.gov.pk](https://pmru.kp.gov.pk/e-domicile.php) |

---

## Architecture & $0 Free-Tier Stack

| Layer | Technology | Responsibility |
| :--- | :--- | :--- |
| **Frontend UI** | Next.js 16 (App Router), React 19, TypeScript, Tailwind CSS, Motion, Radix Dialog | Public service showcase, unified Citizen/Admin login, ChatGPT-style history sidebar, interactive checklists, and Admin CMS (`/admin`). |
| **Backend API** | FastAPI (Python 3.11+), Pydantic v2, `slowapi`, PyJWT | Citizen Q&A (`/api/query`), Search History (`/api/history`), Outdated Reports (`/api/report-outdated`), and RBAC Admin CMS (`/api/admin/*`). |
| **Hybrid Retrieval** | Supabase `pgvector` (768-dim HNSW Cosine) + `rank-bm25` + RRF | Pre-filtered `status = 'active'` dense + lexical search fused via Reciprocal Rank Fusion. |
| **Embeddings** | Google `gemini-embedding-001` (768-dim) → OpenRouter `text-embedding-3-small` fallback | Zero local ML RAM footprint (<150 MB total backend RAM). |
| **LLM Router** | **Groq** (`openai/gpt-oss-120b`) → **Google Gemini** (`gemini-4-hydrogen`) → **OpenRouter** (`openrouter/free`) → **Direct Excerpts** | Automatic failover on HTTP 429, 5xx, timeout, or invalid JSON schema, logged to `llm_events`. |
| **Database & Auth** | Supabase (PostgreSQL + `pgvector` + Auth) | Stores `departments`, `documents`, `document_chunks`, `query_cache`, `search_history`, `outdated_reports`, and `llm_events`. |
| **Automation** | GitHub Actions (`.github/workflows/check_sources.yml`) | Daily cron (`0 2 * * *` UTC) SHA-256 drift detection on official URLs. |

---

## Security, Privacy & Role Separation

- **Dual-Layer PII Guardrail**: Client and server regex filters block 13-digit CNIC numbers, passport numbers, and OTP codes (`HTTP 400`) before reaching any LLM, cache, or log.
- **Citizen Access**: Public visitors can browse all 4 departments and their sub-services without logging in. Signing in (Email/Password or **Google OAuth** via Supabase) unlocks the AI Query Bar and synced Search History.
- **Admin Access (`/admin`)**: Protected by fixed Administrator credentials (`ADMIN_USERNAME` / `ADMIN_PASSWORD` in `backend/.env`, `POST /api/admin/login`) with **no Google OAuth** and **no public sign-up**. Standard citizen tokens receive `HTTP 403` on all `/api/admin/*` routes.

---

## Repository Structure

```text
gov-guide/
├── backend/
│   ├── app/
│   │   ├── api/               # citizen.py, admin.py, health.py
│   │   ├── core/              # config.py, auth.py, cache.py, guardrails.py, llm_router.py, schemas.py
│   │   ├── db/                # schema.sql (7 Postgres + pgvector tables), supabase_client.py
│   │   ├── ingestion/         # parser.py, chunker.py, sync_job.py
│   │   ├── retrieval/         # pgvector_store.py, bm25_index.py, hybrid_retriever.py
│   │   └── main.py            # FastAPI entrypoint, CORS & rate limiting
│   ├── tests/                 # pytest suite (guardrails, LLM fallback, RBAC, supersession)
│   ├── .env.example
│   └── requirements.txt
├── frontend/
│   ├── src/app/               # / (Citizen Portal), /login, /admin
│   ├── src/components/        # ChatSidebar, AnswerCard, ServiceCardsGrid, AuthModal, etc.
│   └── src/lib/               # api.ts, supabase.ts, constants.ts, pii-guard.ts, types.ts
├── data/verified_guides/      # Curated official Markdown guides (nadra, dgip_passport, vehicle_traffic, domicile)
├── supabase/migrations/       # 001_init_schema.sql
└── .github/workflows/         # check_sources.yml (daily SHA-256 check)
```

---

## Local Setup & Running

### 1. Clone & Configure Supabase
1. Run [backend/app/db/schema.sql](backend/app/db/schema.sql) in your **Supabase SQL Editor** (enables `pgvector`, creates all 7 tables + `match_active_chunks` RPC, and seeds the 4 departments).
2. In **Supabase Dashboard → Authentication → Providers**, enable **Email** and **Google** (add your Google OAuth Client ID/Secret and callback URL `https://<project-ref>.supabase.co/auth/v1/callback`).

### 2. Backend Setup & Seed

```powershell
cd backend
python -m venv .venv
.\.venv\Scripts\pip.exe install -r requirements.txt
Copy-Item .env.example .env   # Fill in Supabase, Groq, Gemini, OpenRouter, and Admin credentials
.\.venv\Scripts\python.exe -m app.ingestion.sync_job --seed-local
.\.venv\Scripts\uvicorn.exe app.main:app --reload --port 8000
```

- Swagger UI: `http://127.0.0.1:8000/docs`
- Health Check: `GET http://127.0.0.1:8000/api/health`

### 3. Frontend Setup

```powershell
cd frontend
npm install
# Create .env.local with NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
# NEXT_PUBLIC_API_MODE=live, NEXT_PUBLIC_API_URL=http://localhost:8000
npm run dev
```

- Citizen Portal: `http://localhost:3000`
- Login Page: `http://localhost:3000/login`
- Admin Console: `http://localhost:3000/admin`

### 4. Automated QA Verification

```powershell
# Backend tests (LLM fallback, supersession, RBAC, PII & citation guardrails)
cd backend
.\.venv\Scripts\pytest.exe -v

# Frontend tests, lint & production build
cd ..\frontend
npm test
npm run lint
npm run build
```
