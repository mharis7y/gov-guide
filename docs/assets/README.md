<div align="center">

# GovGuide

**Get government paperwork right on your first visit.**

A source-verified AI assistant for CNIC, passport, vehicle and domicile procedures in Pakistan.

### [🌐 Visit the live app](https://gov-guide.onrender.com)

![Next.js](https://img.shields.io/badge/Next.js-16-black?logo=nextdotjs)
![React](https://img.shields.io/badge/React-19-149eca?logo=react&logoColor=white)
![FastAPI](https://img.shields.io/badge/FastAPI-Python_3.11-009688?logo=fastapi&logoColor=white)
![Supabase](https://img.shields.io/badge/Supabase-pgvector-3ecf8e?logo=supabase&logoColor=white)
![Render](https://img.shields.io/badge/Hosted_on-Render-46e3b7?logo=render&logoColor=black)

[Live app](https://gov-guide.onrender.com) · [API health](https://govguide-w6sm.onrender.com/api/health) · [API docs](https://govguide-w6sm.onrender.com/docs)

</div>

> The app runs on Render's free tier. After a quiet period, the first request can take up to a minute while the server wakes up.

![GovGuide home page](docs/assets/home.png)

---

## Why GovGuide

Government procedures are spread across several portals, and a missing document often means a second trip. GovGuide answers from curated guides built on official pages, shows where each answer came from, and shows when the information was last verified.

## Services

| Service | What you can ask about | Authority | Coverage | Official portal |
| :--- | :--- | :--- | :--- | :--- |
| **CNIC & NICOP** | New card, renewal, correction, lost card, overseas ID | NADRA | Pakistan | [nadra.gov.pk](https://www.nadra.gov.pk/identityDocument/cnic) |
| **Passport** | New passport, online renewal and related rules | DGIP | Pakistan | [dgip.gov.pk](https://dgip.gov.pk/eServices/online-passport.php) |
| **Vehicle & Tax** | Registration documents, token tax and related steps | KP Excise & Taxation | Khyber Pakhtunkhwa | [kpexcise.gov.pk](https://www.kpexcise.gov.pk/new/mvtax/) |
| **Domicile** | Application checklist, CFC and e-Domicile submission | DC Office / KP CFC | Khyber Pakhtunkhwa | [pmru.kp.gov.pk](https://pmru.kp.gov.pk/e-domicile.php) |

## Features for citizens

- **No account needed.** Open the app and ask.
- **Ask in English or Roman Urdu.**
- **Step-by-step answer cards** with a plain summary.
- **Interactive document checklist** to tick off before visiting the office.
- **Official source links** and a **Last Verified** date on answers.
- **Copy or print** a guide.
- **Saved history** in a chat-style sidebar.
- **Report outdated information** in one click.
- **Personal-ID protection:** CNIC, passport, mobile and OTP patterns are blocked.
- **Light and dark themes**, on desktop and mobile.

![Answer card with steps, document checklist and citations](docs/assets/answer-card.png)
<sub>Answer card shown in the app's demo (preview) mode with sample data.</sub>

| Official sources | Mobile |
| :---: | :---: |
| <img src="docs/assets/official-sources.png" alt="Official sources panel" width="640"> | <img src="docs/assets/mobile.png" alt="Mobile home page" width="220"> |

## Features for administrators

- **Secure sign-in** at [`/admin`](https://gov-guide.onrender.com/admin), with no public sign-up.
- **Upload guides** (PDF, Markdown or pasted text) per department.
- **Automatic versioning:** the previous version is marked superseded and saved answers are cleared.
- **Report and drift triage:** review citizen reports and source-change alerts.
- **Overview and telemetry:** statistics and system health.
- **Maintenance:** clear a department's cache or trigger a Render redeploy.

![Admin console](docs/assets/admin-console.png)

<sub>Screenshots were taken from a local run of this code. The admin view has no database connected, so it lists no documents.</sub>

---

## Architecture

![System architecture](docs/assets/architecture.svg)

### How a question is handled

```mermaid
sequenceDiagram
    autonumber
    actor C as Citizen
    participant W as Next.js app
    participant A as FastAPI
    participant D as Supabase
    participant L as LLM providers
    C->>W: Ask a question
    W->>W: Block personal IDs
    W->>A: POST /api/query
    A->>A: Rate limit and ID check
    A->>D: Look up cached answer
    alt Cache hit
        D-->>A: Saved answer
    else Cache miss
        A->>D: Vector search (active guides only)
        A->>A: BM25 search and rank fusion (top 5)
        A->>L: Question and retrieved text
        L-->>A: Structured answer
        A->>A: Keep only retrieved source links
        A->>D: Cache the answer
    end
    A-->>W: Answer, sources, last verified date
    W-->>C: Answer card and checklist
```

If nothing relevant is found, or the question is outside the four services, GovGuide says so and links to the official portals.

### How information stays current

```mermaid
flowchart LR
    G[Verified guides] --> K[Chunk by section] --> E[Embed] --> S[(Supabase)]
    U[Admin upload] --> K
    T[Daily GitHub Action] --> H{Official page changed?}
    H -- Yes --> R[Open a report]
    R --> P[A person reviews it]
    P --> U
    H -- No --> V[Verified unchanged]
```

The daily check never edits a guide by itself. See [its limits](#daily-check).

## Technology

| Layer | Technology | Role |
| :--- | :--- | :--- |
| Frontend | Next.js 16, React 19, TypeScript, Tailwind CSS | Citizen portal and admin console |
| Backend | FastAPI, Pydantic, slowapi, PyJWT | Q&A, history, reports, admin API |
| Retrieval | pgvector, `rank-bm25`, Reciprocal Rank Fusion | Meaning and keyword search |
| Embeddings | Gemini `gemini-embedding-001` (768-dim) | No local ML models to host |
| Answers | Groq → Gemini → OpenRouter → official excerpts | Automatic failover |
| Data | Supabase PostgreSQL | Guides, chunks, cache, history, reports, events |
| Automation | GitHub Actions | Daily source change detection |
| Hosting | Render (frontend and backend) | Deploys from `main` |

## Security and privacy

- Personal-ID patterns are filtered in the browser and again on the server, before any AI call.
- Questions are rate limited (15 per minute per IP) and reports too (5 per minute).
- Admin routes need an administrator token.
- Questions and answers are saved in the database under an anonymous session ID. No name or account is asked for.

## Quality checks

The backend has a `pytest` suite (97 tests passing when this README was written) covering model fallback, access control, guardrails and ingestion. The frontend tests cover the personal-ID filter (12 tests).

---

## Run it locally

### 1. Clone & Configure Supabase
1. Run [backend/app/db/schema.sql](backend/app/db/schema.sql) in your **Supabase SQL Editor** (enables `pgvector`, creates all 7 tables + `match_active_chunks` RPC, and seeds the 4 departments). On a database that already exists, run [supabase/migrations/002_documents_live_hash.sql](supabase/migrations/002_documents_live_hash.sql) instead (it adds `documents.live_hash` for the daily check; safe to run twice).
2. Citizens do not log in, so you do not need to enable any sign-in provider in Supabase.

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
# Create .env.local with NEXT_PUBLIC_API_MODE=live, NEXT_PUBLIC_API_URL=http://localhost:8000
# (the frontend no longer needs the Supabase keys)
npm run dev
```

- Citizen Portal: `http://localhost:3000`
- `http://localhost:3000/login` only redirects to the admin sign-in (there is no citizen login)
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

## Project structure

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
│   ├── src/components/        # ChatSidebar, AnswerCard, ServiceCardsGrid, etc.
│   └── src/lib/               # api.ts, constants.ts, pii-guard.ts, types.ts
├── data/verified_guides/      # Curated official Markdown guides (nadra, dgip_passport, vehicle_traffic, domicile)
├── docs/                      # assets/ (screenshots, diagram), data-track-review.md
├── supabase/migrations/       # 001_init_schema.sql, 002_documents_live_hash.sql
├── backups/                   # local snapshots from scripts.export_snapshot (ignored by git)
└── .github/workflows/         # check_sources.yml (daily SHA-256 check)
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

---

## Disclaimer

GovGuide is an independent project and is not an official government service. Always confirm fees and requirements on the linked official portal.
