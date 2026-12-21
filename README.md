# GovGuide — Citizen Government Services Assistant (MVP)

A zero-cost ($0/month), zero-login, source-verified web assistant helping Pakistani citizens complete essential government paperwork accurately on their first visit. Every answer is grounded strictly in active official government guides and includes step-by-step instructions, an interactive required-document checklist, clickable official portal citations, a visible **Last Verified** date, and one-click **Outdated Info Reporting**.

---

## Core MVP Services

| Service | Authority | MVP Jurisdiction | Covered Procedures |
| :--- | :--- | :--- | :--- |
| **CNIC Services** | NADRA | Federal (Nationwide) | Fresh CNIC (18+), Renewal, Modification / Reprint |
| **Passport Services** | DGIP | Federal (Nationwide) | New Machine Readable Passport (MRP), Renewal, Normal vs. Urgent |
| **Vehicle Registration** | Excise & Taxation | Punjab *(Single Primary MVP Jurisdiction)* | New Registration, Annual Token Tax Renewal, Ownership Transfer |
| **Domicile Certificate** | DC Office / e-Khidmat | Punjab *(Single Primary MVP Jurisdiction)* | New Application Checklist, Office Flow, Duplicate / Update |

> **Privacy & Trust Guarantees:** No user accounts or logins. Dual-layer client + server regex guardrails block 13-digit CNIC numbers, passport numbers, and OTPs before they ever reach an LLM, cache, or log. Out-of-scope queries return a safe fallback with direct official portal links instead of guessing.

---

## System Architecture

![GovGuide Minimal MVP High-Level System Architecture](./system%20design/high-level-system-architecture.png)

### Tech Stack ($0 Free-Tier)

| Layer | Technology | Hosting / Tier |
| :--- | :--- | :--- |
| **Frontend UI** | Next.js (App Router), React, TypeScript, Tailwind CSS, Motion, Radix Dialog | Vercel (Hobby Free) |
| **Backend API & RAG** | FastAPI (Python 3.11+), Pydantic v2, `slowapi`, Gemini 2.5 Flash + Groq Fallback | Render (Free Web Service, 512 MB RAM) |
| **Embeddings** | Google `text-embedding-004` (768-dim API — zero local PyTorch RAM overhead) | Free API Tier |
| **Vector Search** | Qdrant Cloud (`govguide_docs`, 768-dim Cosine, `is_active = true` filter) | Qdrant Cloud (1 GB Free) |
| **Database & Cache** | Supabase PostgreSQL (`official_sources`, `query_cache`, `outdated_reports`, `ingestion_logs`) | Supabase (500 MB Free) |
| **Automation** | Python (`httpx`, `BeautifulSoup4`, `pypdf`, SHA-256 diffing) + Daily Cron (`0 2 * * *` UTC) | GitHub Actions (Free) |

---

## Monorepo Folder Structure

```text
gov-guide/
├── frontend/                  # Next.js + TypeScript + Tailwind CSS (Haris — Deployed on Vercel)
├── backend/                   # FastAPI RAG API, PII middleware & cache (Qudrat — Deployed on Render)
│   ├── app/                   # main.py, rag.py, guardrails.py, cache.py, schemas.py, config.py
│   └── tests/                 # Pytest suite: PII blocks, citations & rate limits (Parkha)
├── ingestion/                 # Scraper, HTML/PDF cleaner, SHA-256 diff & Qdrant upserter (Noor)
├── data/verified_guides/      # Curated official Markdown fallback guides for bot-blocked portals (Noor)
├── supabase/migrations/       # 001_init_schema.sql — 4 Postgres tables + indexes (Qudrat)
├── .github/workflows/         # daily-check.yml — 02:00 UTC automated change detection (Noor)
├── system design/             # High-level architecture & runtime workflow diagrams
├── Agents.md                  # Full SRS technical specification & API contracts
└── Team_Task.md               # 4-member 7-day execution playbook & RACI matrix
```

---

## Team Ownership

| Member | Track & Responsibility | Primary Directories |
| :--- | :--- | :--- |
| **Qudrat Ullah** | Project Setup, GitHub Repo, API Config, Supabase DB, Qdrant DB, FastAPI Backend & RAG Engine | `/backend/app`, `/supabase/migrations` |
| **Muhammad Noor Hassan** | Official URL/PDF Audit, Scraper, SHA-256 Diffing, Qdrant Indexing & GitHub Actions Cron | `/ingestion`, `/data/verified_guides`, `/.github/workflows` |
| **Haris** | Mobile-First Next.js UI/UX, Client PII Guardrail, Checklists, Modals & Vercel Deployment | `/frontend` |
| **Parkha Zeb** | API Contract Validation, 30-Query Golden QA Suite, `pytest` Guardrail Tests & Release | `/backend/tests`, QA & Docs |

---

## Getting Started (Cloning & Local Setup)

### 1. Clone the Repository

```bash
git clone https://github.com/mharis7y/gov-guide.git
cd gov-guide
```

### 2. Run the Frontend Locally (Works Standalone in Mock Mode)

```bash
cd frontend
npm install
cp .env.example .env.local
npm run dev
```

Open **`http://localhost:3000`**. By default, `NEXT_PUBLIC_API_MODE=mock` runs SRS-compliant fixtures for all 4 services plus a bottom-right **QA Sim** toolbar to test cached hits, Render cold starts, safe fallbacks, and `HTTP 429` rate limits.

To connect the live FastAPI backend later, update `frontend/.env.local`:

```env
NEXT_PUBLIC_API_MODE=live
NEXT_PUBLIC_API_URL=http://localhost:8000
```

### 3. Run Frontend Verification Checks

```bash
cd frontend
npm test        # Client PII regex guardrail & SRS contract tests
npm run lint    # ESLint + React checks
npm run build   # Production build verification
```

### 4. Backend & Ingestion Setup *(Added in Tracks A & B)*

- **Backend (`/backend`):** Python 3.11+, FastAPI, `uvicorn app.main:app --reload --port 8000`.
- **Database (`/supabase/migrations`):** Run `001_init_schema.sql` in Supabase SQL Editor.
- **Ingestion (`/ingestion`):** Run the CLI to clean, hash, chunk, and upsert active official guides into Qdrant `govguide_docs`.

---

## Git & Collaboration Workflow

1. Create a feature branch off `main` for your track:
   ```bash
   git checkout -b feat/frontend-search-ui
   git checkout -b feat/backend-rag-api
   git checkout -b feat/data-ingestion
   git checkout -b feat/qa-guardrail-tests
   ```
2. Never commit `.env`, `.env.local`, or secret API keys.
3. Open a Pull Request into `main` with at least 1 peer review and passing checks (`npm run build` / `pytest`). Never force-push to `main`.

---

## Key Project Documents

- [Agents.md](./Agents.md) — Complete Minimal MVP SRS, Schemas, Constraints & REST API Contracts
- [Team_Task.md](./Team_Task.md) — 4-Member Day-by-Day Task Division, RACI Matrix & Handoff Checkpoints
