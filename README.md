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
| **Embeddings** | Google `gemini-embedding-001` (768-dim). Optional OpenRouter `text-embedding-3-small` fallback, **off by default** (`OPENROUTER_EMBEDDING_FALLBACK=true` turns it on; vectors from different models cannot be compared) | Zero local ML RAM footprint (<150 MB total backend RAM). |
| **LLM Router** | **Groq** (`openai/gpt-oss-120b`) → **Google Gemini** (`gemini-4-hydrogen`) → **OpenRouter** (`openrouter/free`) → **Direct Excerpts** | Automatic failover on HTTP 429, 5xx, timeout, or invalid JSON schema, logged to `llm_events`. |
| **Database & Auth** | Supabase (PostgreSQL + `pgvector` + Auth) | Stores `departments`, `documents`, `document_chunks`, `query_cache`, `search_history`, `outdated_reports`, and `llm_events`. |
| **Automation** | GitHub Actions (`.github/workflows/check_sources.yml`) | Daily cron (`0 2 * * *` UTC) SHA-256 drift detection on the official pages each guide uses (see [Data and Daily Check](#data-and-daily-check)). |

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
│   │   ├── ingestion/         # parser.py, chunker.py, sync_job.py (load guides, daily check), cache_hooks.py
│   │   ├── retrieval/         # pgvector_store.py, bm25_index.py, hybrid_retriever.py
│   │   └── main.py            # FastAPI entrypoint, CORS & rate limiting
│   ├── scripts/               # check_setup.py, search_eval.py, export_snapshot.py
│   ├── tests/                 # pytest suite (guardrails, LLM fallback, RBAC, supersession, ingestion, search test, section sources)
│   ├── .env.example
│   └── requirements.txt
├── frontend/
│   ├── src/app/               # / (Citizen Portal), /login, /admin
│   ├── src/components/        # ChatSidebar, AnswerCard, ServiceCardsGrid, AuthModal, etc.
│   └── src/lib/               # api.ts, supabase.ts, constants.ts, pii-guard.ts, types.ts
├── data/verified_guides/      # Curated official Markdown guides (nadra, dgip_passport, vehicle_traffic, domicile)
├── docs/                      # data-track-review.md (what was checked, what is unconfirmed)
├── supabase/migrations/       # 001_init_schema.sql, 002_documents_live_hash.sql
├── backups/                   # local snapshots from scripts.export_snapshot (ignored by git)
└── .github/workflows/         # check_sources.yml (daily SHA-256 check)
```

---

## Local Setup & Running

### 1. Clone & Configure Supabase
1. Run [backend/app/db/schema.sql](backend/app/db/schema.sql) in your **Supabase SQL Editor** (enables `pgvector`, creates all 7 tables + `match_active_chunks` RPC, and seeds the 4 departments). On a database that already exists, run [supabase/migrations/002_documents_live_hash.sql](supabase/migrations/002_documents_live_hash.sql) instead (it adds `documents.live_hash` for the daily check; safe to run twice).
2. In **Supabase Dashboard → Authentication → Providers**, enable **Email** and **Google** (add your Google OAuth Client ID/Secret and callback URL `https://<project-ref>.supabase.co/auth/v1/callback`).

### 2. Backend Setup & Seed

```powershell
cd backend
python -m venv .venv
.\.venv\Scripts\pip.exe install -r requirements.txt
Copy-Item .env.example .env   # Fill in Supabase, Groq, Gemini, OpenRouter, and Admin credentials
.\.venv\Scripts\python.exe -m app.ingestion.sync_job --seed-local   # more in "Data and Daily Check" below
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

---

## Data and Daily Check

Owner: Track B (data). Notes on what was checked and what is unconfirmed: [docs/data-track-review.md](docs/data-track-review.md).

### The guides
- One Markdown file per department in `data/verified_guides/`. The facts come from official pages only. Items nobody could confirm are marked inside the guide.
- Each section can end with a `Source:` line. The first `https` link on that line becomes the citation link of the chunks of that section. A section with no link uses the `source_url` at the top of the guide.

### Load the guides
Run from `backend/`, with `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY` and `GEMINI_API_KEY` in `backend/.env` (keys go only in `.env`, never in git):

```bash
python -m scripts.check_setup                           # OK or FAIL for each key, the tables and a test embedding (never prints a key)
python -m app.ingestion.sync_job --seed-local           # loads a guide only if its text changed
python -m app.ingestion.sync_job --seed-local --force   # loads all four guides again
```

- Without `--force`, a guide whose text did not change prints `Unchanged` and is skipped. Use `--force` after a change in the chunker, after changing the embedding model, or to bring the guides back after an admin upload replaced them.
- The order is safe: the new version is saved first. The old version is switched off only after every chunk was saved, then the saved answers of that department are cleared. A failed run leaves the old version active.
- Vectors from different embedding models cannot be compared. If `GEMINI_EMBEDDING_MODEL` changes, load again with `--force`.

### Search test
Our own small question sets are in `backend/tests/eval/`. They were written by us from the same guides, so this is a smoke test, not a measure of accuracy.

```bash
python -m scripts.search_eval --set all            # uses the real database function
python -m scripts.search_eval --local --set all    # needs only GEMINI_API_KEY
```

It prints the top score and the rank of the right chunk for each question, and the scores of off-topic questions. Look at the lowest real score before changing the score cutoff.

### Daily check
- **What runs:** [`check_sources.yml`](.github/workflows/check_sources.yml) runs every day at 02:00 UTC (07:00 in Pakistan). It runs `python -m app.ingestion.sync_job --check-live`. To run it by hand: GitHub, **Actions**, **Daily Official Source SHA-256 Check**, **Run workflow**. Or run the same command on your computer.
- **Secrets:** add them in GitHub, **Settings**, **Secrets and variables**, **Actions**. The check itself needs `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY`. The workflow also passes `GEMINI_API_KEY` and `OPENROUTER_API_KEY`, which the check does not use.
- **How it works:** for each guide it downloads the official pages listed in `LIVE_WATCH` (in `sync_job.py`) and hashes the page text. It compares each hash with the one saved in `documents.live_hash` (migration 002). The first run only saves the hashes. If a page changed, it creates **one** open report (`drift_detected`) for that document, which the Admin console shows under reports. It never changes or deletes a guide.
- **Reading the log:** `Verified unchanged` means every page was downloaded and none changed. `Drift detected` means a page changed and a report was made. `NOT checked today` means a page could not be downloaded. That is never counted as unchanged and the "last checked" date does not move. The last line, `Daily check summary`, lists the guides that were not fully checked.
- **Limits:**
  - The domicile page (`cfc.kp.gov.pk`) loads its document list with JavaScript. The check only sees an empty page, so it cannot see changes there. The log says so. Check it by hand.
  - The FBR rate card (a PDF, used for the vehicle advance tax) is not watched. Check it by hand each June.
  - NADRA may block GitHub's servers. Then the log shows `NOT checked today` and the job still ends green, so read the summary line.
  - A changed hash only means the text of the page changed (a news line can do it too). A person must read the page and decide.
  - Passing the check does not make the guide correct. It only says the page did not change since the first run.

### Backup for the demo
- **Already safe in git:** the four guides. Loading them again (`--seed-local --force`) rebuilds the documents and chunks in about a minute and needs a Gemini key.
- **Not in git:** documents uploaded in the Admin console, saved answers, search history and reports.
- **Snapshot:** `python -m scripts.export_snapshot` (from `backend/`) writes `backups/snapshot-<date>-<time>.json`, a **read-only** copy of the active documents and chunks (text, section, source link, version). It leaves out vectors and keys, and `backups/` is ignored by git. Run it before the demo.
- **Restore:**
  1. Guides missing or replaced: `python -m app.ingestion.sync_job --seed-local --force`.
  2. An uploaded document is gone: upload its text again in the Admin console. The text is in the snapshot under `chunks`, in the `chunk_text` of each section.
  3. Whole database lost: create a new Supabase project, run `schema.sql`, fill `backend/.env`, then run `--seed-local`.
- **Before the demo:** run `check_setup`, ask one question for each of the four services, and run the snapshot.
