**SOFTWARE REQUIREMENTS SPECIFICATION (SRS) — MINIMAL VIABLE PRODUCT** 

# **GovGuide: Citizen Government Services** 

# **Assistant** 

Complete Minimal MVP Specification, System Design, Zero-Cost Technology Stack, Constraints & 1-Week Execution Roadmap 

|**Document ID / Version**|GOVGUIDE-SRS-MVP-1.0 (Baseline Specification)|
|---|---|
|**Date**|December 21, 2026|
|**Source Reference**|GovGuide Project Proposal for Approval (December 21, 2026)|
|**Target Timeline**|1 Week (5 Core Proposal Build Days + 2 QA, Hardening & Launch Days)|
|**Target Infrastructure Budget**|$0 / Month (100% Free-Tier Managed Cloud Stack)|
|**Project Team (4 Members)**|Qudrat Ullah, Muhammad Noor Hassan, Parkha Zeb, Haris|
|**Core Service Scope**|CNIC (NADRA), Passport (DGIP), Vehicle Registration & Renewal, Domicile<br>Certificate|



**EXECUTIVE SPECIFICATION SUMMARY:** This document translates the approved GovGuide high-level proposal into an actionable, build-ready Minimal Viable Product (MVP) Software Requirements Specification. It defines every technology component and its exact engineering role, functional and non-functional requirements, end-to-end system design (architecture, workflows, database schema, vector schema, and REST API contracts), a realistic 7-day implementation roadmap, critical technical constraints and mitigations, and a detachable 4-member task execution guide at the end. 

#### **Document Roadmap** 

|**Section**|**Contents**|**Section**|**Contents**|
|---|---|---|---|
|**Section 1**|Introduction, Problem & MVP Scope|Section 5|System Design, Schemas & API Contracts|
|**Section 2**|Complete $0 Technology Stack|Section 6|1-Week (7-Day) Realistic Roadmap & Git<br>Flow|
|**Section 3**|Functional Requirements (FR-01–FR-10)|Section 7|Constraints, Risks & Concrete Mitigations|
|**Section 4**|Non-Functional Requirements (NFR)|Section 8 + App.|Acceptance Sign-Off & 4-Member Task<br>Guide|



**GOVGUIDE MVP — DETACHABLE 4-MEMBER TEAM EXECUTION GUIDE** 

## **1. Introduction & Minimal MVP Scope** 

### **1.1 Purpose & Context** 

Everyday citizens lose significant time and money at government offices because official procedure documentation is fragmented across government websites, scanned PDFs, and contradictory social media posts. GovGuide solves this with a zero-cost, zero-login web assistant that answers procedural queries strictly from verified official government guides. Every answer enforces three non-negotiable trust guarantees: a required document checklist, clickable official portal URLs, and a visible Last Verified date. 

### **1.2 In-Scope MVP Domains (Four Core Services)** 

To guarantee reliable delivery within one week without diluting factual accuracy, the MVP strictly covers four highdemand citizen service categories: 

|**#**|**Service Domain**|**MVP Covered Procedures**|**Jurisdiction Boundary (MVP)**|
|---|---|---|---|
|**1**|CNIC Services (NADRA)|Fresh CNIC (18+), Renewal, Modification / Reprint<br>checklists, fee tiers, and official Pak-Identity / NADRA<br>portal links.|Federal (Nationwide uniform rules via<br>`nadra.gov.pk`/`id.nadra.gov.pk`).|
|**2**|Passport Services (DGIP)|New Machine Readable Passport (MRP), Renewal,<br>Normal vs. Urgent documentation steps, and<br>submission flow.|Federal (Nationwide uniform rules via<br>`dgip.gov.pk`/<br>`onlinemrp.dgip.gov.pk`).|
|**3**|Vehicle Registration &<br>Renewal|New vehicle registration documents, annual token tax<br>renewal flow, and ownership transfer checklist.|Single Primary Jurisdiction (e.g., Punjab<br>Excise OR Islamabad Excise — explicitly<br>badged in UI).|
|**4**|Domicile Certificate|New application document checklist, Deputy<br>Commissioner / e-Services office submission flow,<br>duplicate/update rules.|Single Primary Jurisdiction (e.g., ICT OR<br>Punjab/KP e-Services — explicitly<br>badged in UI).|



**CRITICAL MVP SCOPING RULE (PROVINCIAL JURISDICTION):** Vehicle Registration and Domicile rules vary substantially across Pakistani provinces (Punjab, Sindh, KP, Balochistan, ICT). Mixing multiple provincial guides in a 1- week MVP creates contradictory answers. On Day 1, the team MUST lock one primary jurisdiction for Vehicle and Domicile and display a clear jurisdiction badge on every response. 

### **1.3 Explicit Out-of-Scope Items (Deferred Post-MVP)** 

- **No Accounts / Login:** User accounts, citizen login/signup, authentication tokens, or personal chat history. 

- **No Government API Integration:** Direct form submission, application status lookup, or live integration with NADRA/DGIP/Excise APIs. 

- **No Payments:** Payment gateways, challan generation, or fee collection. 

- **No Voice / Full Urdu UI:** Voice input/output or full multi-language UI translation (MVP supports English UI/answers and best-effort understanding of Roman-Urdu queries). 

- **Deferred Expansion:** Additional departments (Traffic e-Challan, FBR Tax Filing, Arms Licenses, all provinces simultaneously). 

GovGuide Team Sprint Handbook  |  Qudrat Ullah • M. Noor Hassan • Parkha Zeb • Haris 

Page 2 of 11 

**GOVGUIDE MVP — DETACHABLE 4-MEMBER TEAM EXECUTION GUIDE** 

## **2. Complete Technology Stack & Engineering Use ($0 Free-Tier)** 

The architecture strictly preserves every tool selected in the approved proposal (FastAPI on Render, Responsive Web App on Vercel, Qdrant Cloud, Supabase PostgreSQL, GitHub Actions) and specifies the concrete AI, scraping, validation, and testing libraries required to make the system run end-to-end at $0 cost. 

|**Layer / Component**|**Selected Technology**|**Free-Tier Quota /**<br>**Limit**|**Exact Role in GovGuide MVP**|
|---|---|---|---|
|**Frontend**<br>**Framework**|Next.js (App Router), React,<br>TypeScript, Tailwind CSS|Open Source ($0)|Responsive mobile-first UI: 4 service quick-cards, search<br>bar, PII warning banner, step cards, checkable document<br>list, citations, Last Verified stamp, Report Outdated<br>modal.|
|**Frontend Hosting**|Vercel (Hobby Tier)|100 GB bandwidth/mo,<br>auto GitHub CD, HTTPS|Hosts and serves the production web UI globally with<br>zero infrastructure configuration.|
|**Backend API**|FastAPI (Python 3.11+),<br>Uvicorn, Pydantic v2|Open Source ($0)|Async REST API serving`/api/ask`,`/api/sources`,<br>`/api/reports`,`/api/health`; enforces strict JSON<br>response validation and OpenAPI`/docs`.|
|**Backend Hosting**|Render (Free Web Service)|750 hrs/mo, 512 MB<br>RAM, sleeps after 15<br>min idle|Runs FastAPI container directly from GitHub`main`branch<br>with automatic HTTPS.|
|**Vector Search**|Qdrant Cloud (Free Tier)|1 GB RAM/storage<br>cluster (tens of<br>thousands of chunks)|Stores 768-dim cosine embeddings of official guide<br>chunks; enforces mandatory payload filter`is_active =`<br>`true`+`service_category`.|
|**Relational DB &**<br>**Query Cache**|Supabase (PostgreSQL Free<br>Tier) via`supabase-py`|500 MB DB, 50k<br>monthly requests|Stores`official_sources`(URLs, SHA-256 hashes,<br>verified dates),`query_cache`(fast repeat Q&A),<br>`outdated_reports`, and`ingestion_logs`.|
|**Grounded LLM**<br>**Synthesizer**|Google Gemini API (`gemini-`<br>`2.5-flash`Free Tier) + Groq<br>(`llama-3.3-70b-`<br>`versatile`) Fallback|Free-tier RPM/RPD<br>quotas (protected by<br>cache)|Converts retrieved Qdrant chunks into strict JSON<br>(`summary`,`steps`,`checklist`,`citations`) at<br>`temperature = 0.0`. Zero ungrounded generation.|
|**Embedding Model**|Google`text-embedding-`<br>`004`(768-dim API)|Free-tier API quota (0<br>MB local RAM)|Embeds guide chunks and user queries via HTTP API,<br>avoiding PyTorch/SentenceTransformers OOM crashes<br>on Render's 512 MB RAM limit.|
|**Scraping & Parsing**|`httpx`,`BeautifulSoup4`,<br>`lxml`,`pypdf`,`hashlib`(SHA-<br>256)|Open Source ($0)|Fetches official HTML pages and PDF guides, strips<br>navbars/scripts/timestamps, normalizes text, computes<br>SHA-256 diff hashes, with curated Markdown fallback.|
|**Automation &**<br>**Change Check**|GitHub Actions|2,000 mins/mo (private)<br>/ unlimited (public)|Runs daily cron (`0 2 * * *`UTC) to check official pages<br>for SHA-256 changes, safely re-index updated guides,<br>and keep Supabase active.|
|**Security & Abuse**<br>**Controls**|Regex PII Filter +`slowapi`<br>Rate Limiter + FastAPI CORS|Open Source ($0)|Blocks CNIC/Passport/OTP patterns before LLM or DB<br>logging; caps requests to 15/min/IP; restricts CORS to<br>production Vercel domain.|
|**QA & Version**<br>**Control**|GitHub, Pytest, Swagger UI|Free Tier ($0)|Feature-branch PR workflow, automated guardrail unit<br>tests, and 30-query Golden QA verification suite.|



**WHY API EMBEDDINGS INSTEAD OF LOCAL MODELS:** Render's free tier enforces a strict 512 MB RAM ceiling. Installing PyTorch + `sentence-transformers` consumes 600–900 MB RAM and causes instant deployment OOM crashes. Using API-based embeddings ( `text-embedding-004` ) keeps FastAPI memory footprint under 150 MB while maintaining zero monetary cost. 

GovGuide Team Sprint Handbook  |  Qudrat Ullah • M. Noor Hassan • Parkha Zeb • Haris 

Page 3 of 11 

**GOVGUIDE MVP — DETACHABLE 4-MEMBER TEAM EXECUTION GUIDE** 

## **3. Functional Requirements (FR)** 

Every requirement below is scoped for 1-week MVP delivery and mapped to objective, testable acceptance criteria. 

|**ID**|**Requirement Name**|**Priority**|**Specification & Verifiable Acceptance Criteria**|
|---|---|---|---|
|**FR-01**|Service Quick-Select<br>Landing Page|Must|Landing page displays 4 clickable service cards (CNIC, Passport, Vehicle, Domicile),<br>jurisdiction tags, 2–3 sample questions per service, and a single search bar. Zero<br>login wall.|
|**FR-02**|Source-Grounded RAG<br>Retrieval|Must|Backend embeds query, queries Qdrant with hard filter`is_active = true`(and<br>optional`service_category`), retrieves top-5 chunks. If top cosine score < 0.45,<br>bypass LLM and return a safe Not Found in Official Guides response with official<br>portal links.|
|**FR-03**|Structured Citizen<br>Answer Card|Must|Every grounded answer returns strict JSON rendered into: (1) plain-language<br>summary, (2) numbered step cards, (3) client-side interactive Required Documents<br>Checklist, (4) clickable official source URLs, and (5) prominent Last Verified date<br>(`YYYY-MM-DD`).|
|**FR-04**|Query Normalization &<br>Caching|Must|Normalize queries (lowercase, trim, collapse spaces, strip trailing punctuation +<br>service filter) to SHA-256 key. Check Supabase`query_cache`before<br>embedding/LLM. Cache hits return in < 500 ms; cache invalidates automatically<br>when service`current_hash`changes.|
|**FR-05**|Dual-Layer PII Safety<br>Guardrail|Must|Persistent safety banner warns citizens never to enter CNIC numbers, passport<br>numbers, or OTPs. Both Frontend and Backend run regex checks (`\b\d{5}-`<br>`?\d{7}-?\d\b`,`\b[A-Z]{2}\d{7}\b`, OTP keywords + 4–6 digits) and reject<br>matches with HTTP 400 before calling LLM or writing logs.|
|**FR-06**|One-Click Outdated Info<br>Reporting|Must|Every answer card displays a Report Outdated Info button opening a lightweight<br>modal (Category: Fee Changed / Document List Changed / Broken Link / Other +<br>optional 250-char note). Submits via`POST /api/reports`and saves to Supabase<br>`outdated_reports`.|
|**FR-07**|Hybrid Official Data<br>Ingestion|Must|Python ingestion CLI fetches official URLs/PDFs (falling back to curated<br>`/data/verified_guides/*.md`for Cloudflare-blocked sites), cleans text, computes<br>SHA-256, chunks (400–600 tokens, 80 overlap), embeds, upserts new active<br>chunks, and marks prior version chunks`is_active = false`.|
|**FR-08**|Daily Automated<br>Change Checks|Must|GitHub Actions scheduled workflow (`0 2 * * *`UTC + manual<br>`workflow_dispatch`) re-checks all active official URLs, compares SHA-256 hashes<br>against`official_sources`, re-indexes changed guides, invalidates stale cache,<br>and preserves existing active chunks if scraping fails.|
|**FR-09**|Rate Limiting & Payload<br>Validation|Must|FastAPI enforces IP rate limits via`slowapi`(15 req/min on`/api/ask`, 5 req/min on<br>`/api/reports`), max query length 300 chars, non-empty validation, and clean<br>HTTP 400/429 JSON error payloads.|
|**FR-10**|Health & Transparency<br>Endpoints|Should|`GET /api/health`verifies FastAPI, Supabase, and Qdrant connectivity;`GET`<br>`/api/sources`returns all active official sources, jurisdictions, URLs, and<br>`last_verified_at`dates for UI transparency.|



GovGuide Team Sprint Handbook  |  Qudrat Ullah • M. Noor Hassan • Parkha Zeb • Haris 

Page 4 of 11 

**GOVGUIDE MVP — DETACHABLE 4-MEMBER TEAM EXECUTION GUIDE** 

## **4. Non-Functional Requirements (NFR)** 

|**ID**|**Category**|**Target Specification**|
|---|---|---|
|**NFR-01**|Latency & Cold-Start UX|Cached responses < 500 ms; warm uncached RAG responses < 4.0 s. Because Render Free<br>Tier sleeps after 15 min idle (30–50 s wake-up), UI must show a clear progressive status<br>message (Waking up verification server...) instead of a broken spinner.|
|**NFR-02**|Zero-Cost Compliance|100% of hosting, database, vector search, AI inference, and cron automation must operate<br>strictly within free tiers ($0/month, no credit card charges).|
|**NFR-03**|Anti-Hallucination<br>Integrity|100% of non-fallback answers must include >= 1 verified official source URL present in the<br>retrieved Qdrant chunks (enforced programmatically by Pydantic post-validation).|
|**NFR-04**|Privacy & Zero-PII Storage|Zero user accounts, zero tracking cookies, zero PII persisted in`query_cache`,<br>`outdated_reports`, or server logs. Blocked PII inputs are rejected in memory without<br>logging.|
|**NFR-05**|Fail-Safe Availability|A failed scrape (HTTP 403/500/timeout on a government website) MUST NEVER delete or<br>deactivate existing verified chunks in Qdrant; last verified version stays live until valid<br>replacement succeeds.|
|**NFR-06**|Mobile-First Usability|Fully usable on 360px–430px mobile viewports and desktop screens with readable<br>typography (>= 14px body), >= 44px tap targets, and WCAG AA monochrome/high<br>contrast.|
|**NFR-07**|Memory Footprint|Render FastAPI service must stay below 250 MB peak RAM (50% safety margin under the<br>512 MB free-tier hard limit).|
|**NFR-08**|Reproducibility|Repository includes`.env.example`, Supabase SQL migration file, single-command ingestion<br>script, and concise`README.md`allowing local setup in under 15 minutes.|



GovGuide Team Sprint Handbook  |  Qudrat Ullah • M. Noor Hassan • Parkha Zeb • Haris 

Page 5 of 11 

**GOVGUIDE MVP — DETACHABLE 4-MEMBER TEAM EXECUTION GUIDE** 

## **5. System Design & Architecture** 

### **5.1 High-Level System Architecture** 

GovGuide follows a decoupled, stateless three-tier RAG architecture paired with an out-of-band serverless ingestion pipeline on GitHub Actions. Separating runtime Q&A serving (Render) from heavy scraping and change detection (GitHub Actions) protects backend stability and stays strictly inside free-tier compute limits. 



![GovGuide Minimal MVP High-Level System Architecture ($0 Free-Tier Stack)](./system%20design/high-level-system-architecture.png)

_Figure 1: GovGuide Minimal MVP High-Level System Architecture ($0 Free-Tier Stack)._ 

### **5.2 End-to-End Runtime & Data Ingestion Workflows** 

Two core pipelines drive the system: Workflow A handles citizen queries with strict safety, caching, and anti-hallucination gates; Workflow B performs daily zero-cost change detection and atomic vector cutover. 



![GovGuide MVP End-to-End Runtime and Ingestion Workflows](./system%20design/runtime-ingestion-workflows.png)

_Figure 2: Runtime Citizen Q&A Request Lifecycle (Workflow A) and Daily Change-Detection Pipeline (Workflow B)._ 

GovGuide Team Sprint Handbook  |  Qudrat Ullah • M. Noor Hassan • Parkha Zeb • Haris 

Page 6 of 11 

**GOVGUIDE MVP — DETACHABLE 4-MEMBER TEAM EXECUTION GUIDE** 

### **5.3 Relational Database Schema (Supabase PostgreSQL)** 

Four minimal tables cover official source registry, SHA-256 version tracking, fast query caching, citizen outdated reports, and automated ingestion audit logs: 

|**Table Name**|**Key Columns & Data Types**|**Indexes & Purpose**|
|---|---|---|
|**`official_sources`**|id (UUID PK), service_category (TEXT: cnic|passport|vehicle|domicile),<br>jurisdiction (TEXT), title (TEXT), url (TEXT UNIQUE), source_mode (TEXT:<br>live_html|live_pdf|curated_md), current_hash (TEXT), active_version<br>(INT), last_verified_at (TIMESTAMPTZ), last_checked_at (TIMESTAMPTZ),<br>status (TEXT: active|scrape_warning)|INDEX(service_category, status). Single<br>source of truth for citations, SHA-256<br>diffing, and visible Last Verified dates.|
|**`query_cache`**|cache_key (TEXT PK — SHA-256 of category+normalized_query),<br>service_category (TEXT), normalized_query (TEXT), response_json<br>(JSONB), source_hash_bundle (TEXT), hit_count (INT DEFAULT 0),<br>created_at (TIMESTAMPTZ), expires_at (TIMESTAMPTZ)|INDEX(service_category, expires_at). Serves<br>repeat questions in < 500 ms; purged per<br>service_category when source hash<br>changes.|
|**`outdated_reports`**|id (UUID PK), service_category (TEXT), query_text (TEXT),<br>reported_source_url (TEXT), issue_type (TEXT:<br>fee_changed|docs_changed|broken_link|other), user_note (TEXT <=<br>250 chars), status (TEXT DEFAULT 'open'), created_at (TIMESTAMPTZ)|INDEX(status, created_at). Stores citizen<br>feedback submitted via one-click Report<br>Outdated button.|
|**`ingestion_logs`**|id (BIGSERIAL PK), source_id (UUID FK -> official_sources), run_status<br>(TEXT: unchanged|updated|failed), old_hash (TEXT), new_hash (TEXT),<br>chunks_upserted (INT), error_message (TEXT), executed_at<br>(TIMESTAMPTZ)|INDEX(executed_at DESC). Audit trail of<br>daily GitHub Actions checks and scrape<br>failure diagnostics.|



### **5.4 Vector Store Schema (Qdrant Cloud)** 

A single Qdrant collection named `govguide_docs` stores semantically chunked official guide sections (vector size: `768` , distance metric: `Cosine` ). Every point carries mandatory metadata payload fields with payload indexes on `is_active` and `service_category` : 

**Listing 1: Qdrant Cloud Vector Point Payload Schema** 

```
Collection: govguide_docs  |  Vectors: 768-dim (Cosine)  |  Indexes: is_active (bool), service_category (keyword)
{
  "doc_id": "nadra-cnic-renewal-v1",
  "service_category": "cnic",          // cnic | passport | vehicle | domicile
  "jurisdiction": "Federal (Pakistan)",
  "source_title": "NADRA CNIC Renewal Official Guide",
  "source_url": "https://id.nadra.gov.pk/e-id/...",
  "content_hash": "e3b0c44298fc1c14...",
  "version": 1,
  "is_active": true,                   // Mandatory filter on every search; old versions flipped to false
  "last_verified": "2026-12-21",
  "chunk_text": "To renew an expired CNIC, applicants must bring original expired CNIC..."
}
```

GovGuide Team Sprint Handbook  |  Qudrat Ullah • M. Noor Hassan • Parkha Zeb • Haris 

Page 7 of 11 

**GOVGUIDE MVP — DETACHABLE 4-MEMBER TEAM EXECUTION GUIDE** 

### **5.5 REST API Contract Specification (FastAPI)** 

|**Endpoint**|**Method**|**Rate Limit**|**Request / Response Contract & Status Codes**|
|---|---|---|---|
|**`/api/ask`**|`POST`|15 req/min/IP|Req:`{query: str (3..300), service_category?: str}`. Res (200):`{found,`<br>`summary, steps[], required_documents[], citations[{title, url}],`<br>`last_verified, jurisdiction, cached}`. Errors:`400`(PII detected / invalid input),<br>`429`(rate limit),`503`(LLM unavailable).|
|**`/api/sources`**|`GET`|30 req/min/IP|Res (200):`{sources: [{service_category, jurisdiction, title, url,`<br>`last_verified_at, status}]}`. Powers transparency list and verified dates.|
|**`/api/reports`**|`POST`|5 req/min/IP|Req:`{service_category, query_text, reported_source_url, issue_type,`<br>`user_note?}`. Res (201):`{report_id, status: 'received'}`.|
|**`/api/health`**|`GET`|60 req/min/IP|Res (200):`{status: 'ok', supabase: 'up', qdrant: 'up', active_sources:`<br>`int}`. Used for deployment checks and warm-up pings.|



**Listing 2: Canonical** **`/api/ask` Grounded JSON Response Schema** 

```
POST /api/ask  ->  HTTP 200 OK (Strict Grounded JSON Response Contract)
{
  "found": true,
  "service_category": "cnic",
  "jurisdiction": "Federal (Pakistan)",
  "summary": "Renew an expired CNIC online via Pak-Identity or in person at any NADRA Registration Center.",
  "steps": [
    "Gather your original expired CNIC and required supporting documents.",
    "Visit your nearest NADRA Registration Center (NRC) or apply via id.nadra.gov.pk.",
    "Complete biometric verification, photograph capture, and pay the applicable fee.",
    "Collect your tracking token and pick up the renewed card on the scheduled date."
  ],
  "required_documents": [
    "Original expired CNIC",
    "Attested copy of relative's CNIC (only if verification is requested)",
    "Applicable fee receipt (Normal / Urgent / Executive)"
  ],
  "citations": [
    {"title": "NADRA CNIC Renewal Official Portal", "url": "https://id.nadra.gov.pk/"}
  ],
  "last_verified": "2026-12-21",
  "cached": false
}
```

### **5.6 Minimal Repository Structure** 

**Listing 3: Monorepo Directory Layout** 

```
govguide/
├── frontend/                  # Next.js + TypeScript + Tailwind CSS (Vercel)
├── backend/                   # FastAPI RAG API, PII middleware & cache (Render)
│   ├── app/                   # main.py, rag.py, guardrails.py, cache.py, schemas.py
│   └── tests/                 # Pytest suite: PII blocks, citations & rate limits
├── ingestion/                 # Scraper, HTML/PDF cleaner, SHA-256 & Qdrant upserter
├── data/verified_guides/      # Curated official Markdown fallback guides (4 services)
├── supabase/migrations/       # 001_init_schema.sql (4 Postgres tables + indexes)
└── .github/workflows/         # daily-check.yml (02:00 UTC SHA-256 verification)
```

GovGuide Team Sprint Handbook  |  Qudrat Ullah • M. Noor Hassan • Parkha Zeb • Haris 

Page 8 of 11 

**GOVGUIDE MVP — DETACHABLE 4-MEMBER TEAM EXECUTION GUIDE** 

## **6. Realistic 1-Week (7-Day) MVP Roadmap & Workflow** 

The approved proposal specifies a 5-day core MVP delivery schedule. To make execution genuinely realistic within a full calendar week (7 days), Days 1–5 execute the exact five proposal milestones in parallel across all four team members, while Days 6–7 absorb real-world integration defects, anti-hallucination QA testing, Render cold-start verification, cache warm-up, and demo rehearsal. 



<!-- Start of picture text -->
GOVGUIDE MVP — 1-WEEK (7-DAY) REALISTIC DELIVERY ROADMAP<br>CORE 5-DAY PROPOSAL SPRINT QA, HARDENING & DEMO BUFFER<br>T1. Repo, Cloud Setup & API Contract Freeze [AII]<br>T2. Official URL/PDF Audit & Curated Corpus [Data]<br>T3. Scraper, Cleaner, SHA-256 & Qdrant Index [Data]<br>T4. FastAPI Core, RAG Synthesis & PII Guard [Backend]<br>T5. Supabase Query Cache & Report Endpoint [Backend]<br>T6. Next.js UI, 4 Cards, Checklists & Modal  [Frontend]<br>T7. GitHub Actions Daily Cron & Live Deploy [Data/BE]<br>T8. 30-Query QA Suite, Security & Mobile UAT [QA]<br>T9. Bug Buffer, Cache Warm-Up & Demo Prep [AII]<br>Start Day 1 Day 2 Day 3 Day 4 (Core Freeze)Day 5 Day 6 (Launch)Day 7<br>Critical Path / Core Milestone Integration / QA Track Parallel Corpus / UI Track Buffer & Release Prep<br><!-- End of picture text -->

_Figure 3: Realistic 1-Week (7-Day) Parallel Delivery Roadmap Aligned to the 5-Day Proposal Core._ 

|**Day**|**Milestone**|**Concrete Deliverables**|**Definition of Done (Gate)**|
|---|---|---|---|
|**Day 1**|Setup, Schema & Official<br>Corpus|Create GitHub repo; provision Supabase, Qdrant, Render,<br>Vercel; run SQL migrations; lock official URLs & single<br>jurisdiction for Vehicle/Domicile; freeze REST API JSON<br>contract.|All cloud accounts live; 4 Postgres<br>tables created; API contract frozen.|
|**Day 2**|Ingestion Pipeline &<br>Vector Index|Build HTML/PDF scraper + curated Markdown fallback corpus;<br>implement text cleaner, SHA-256 hashing, semantic chunking,<br>and Qdrant upsert (`is_active=true`).|>= 40 verified active chunks<br>indexed across CNIC, Passport,<br>Vehicle, Domicile.|
|**Day 3**|Core FastAPI RAG,<br>Guardrails & Cache|Build`/api/ask`,`/api/sources`,`/api/reports`,`/api/health`;<br>wire Gemini`temp=0.0`strict JSON synthesis, cosine >= 0.45<br>gate, server PII regex filter,`slowapi`, and Supabase cache.|10 seed queries return cited<br>checklists; CNIC/Passport input<br>rejected with HTTP 400.|
|**Day 4**|Mobile-First UI & Live<br>Wiring|Build Next.js + Tailwind UI with 4 service cards, client PII alert,<br>step cards, checkable document list, clickable citations, Last<br>Verified badge, cold-start loader, and Report Outdated modal.|End-to-end citizen flow works<br>locally on desktop and 360px<br>mobile viewport.|
|**Day 5**|Automation & Cloud<br>Deployment|Configure GitHub Actions daily cron (`0 2 * * *`UTC); deploy<br>backend to Render and frontend to Vercel; wire HTTPS CORS<br>allowlist and secrets.|Public Vercel URL talks to live<br>Render API; GitHub Actions run<br>completes green.|
|**Day 6**|QA Suite, Hardening &<br>Defect Fixing|Execute 30-Query Golden QA Suite (normal, Roman-Urdu, out-<br>of-scope traps, PII attacks, rate-limit bursts, cache invalidation,<br>mobile UAT); fix all P0/P1 defects.|100% citation compliance, 0<br>hallucinations, 0 PII leaks, all P0<br>bugs closed.|
|**Day 7**|Buffer, Cache Warm-Up<br>& Demo Launch|Pre-warm Supabase query cache for top 15 questions/service;<br>finalize`README.md`and 5-minute demo script; tag`v1.0-mvp`;<br>rehearse live walkthrough.|Demo rehearsed end-to-end; live<br>production link verified and ready.|



### **6.1 Engineering & Git Collaboration Workflow** 

- **Branching Strategy:** Branch directly off `main` using `feat/<track>-<short-name>` or `fix/<issue>` . Never force-push to `main` . 

- **Lightweight PR Gate:** Every Pull Request requires at least one peer review and passing `pytest` / build checks before merge. 

- **Parallel Decoupling:** Day 1 API Contract Freeze allows Frontend (Parkha) to build against mocked JSON while Backend (Qudrat) and Data (Noor) run in parallel. 

GovGuide Team Sprint Handbook  |  Qudrat Ullah • M. Noor Hassan • Parkha Zeb • Haris 

Page 9 of 11 

**GOVGUIDE MVP — DETACHABLE 4-MEMBER TEAM EXECUTION GUIDE** 

## **7. Technical Constraints, Real-World Issues & Mitigations** 

Building a $0 public-service AI assistant in one week exposes predictable infrastructure, data, and compliance risks. The table below documents each constraint and its mandatory architectural mitigation: 

|**#**|**Constraint / Risk**|**Severity**|**Real-World Impact**|**Mandatory MVP Mitigation**|
|---|---|---|---|---|
|**C1**|Gov Portal Scraping<br>Blocks & Downtime|Critical|NADRA, DGIP, and Excise sites often<br>use Cloudflare bot checks (HTTP 403),<br>expired SSL certs, JS rendering, or<br>scanned image PDFs.|Hybrid ingestion: live scraper for clean HTML/PDFs<br>+ versioned`/data/verified_guides/`<br>Markdown snapshots audited from official portals.<br>Never wipe active Qdrant chunks on scrape error.|
|**C2**|Provincial Procedure<br>Variance|High|Vehicle registration and Domicile<br>fees/steps differ across Punjab, Sindh,<br>KP, Balochistan, and ICT, causing<br>conflicting AI answers.|Scope MVP Vehicle & Domicile strictly to ONE<br>clearly labeled primary jurisdiction; enforce<br>`jurisdiction`metadata and UI badge.|
|**C3**|Render Free Tier Cold<br>Starts & 512 MB RAM|High|Server sleeps after 15 min inactivity<br>(30–50 s first-request lag); local ML<br>libraries (PyTorch) cause instant OOM<br>crash.|Use API-based embeddings (RAM < 150 MB);<br>display friendly cold-start wake-up status on UI;<br>run pre-demo health ping before presentations.|
|**C4**|Free-Tier LLM Quotas &<br>Hallucination|Critical|Gemini Free Tier enforces RPM/RPD<br>caps; LLMs may fabricate outdated fees<br>or unverified steps.|Supabase`query_cache`absorbs repeat traffic;<br>`temperature = 0.0`, cosine >= 0.45 gate,<br>Pydantic mandatory-citation validator, and Groq<br>API fallback.|
|**C5**|Citizen PII Submission<br>Risk|Critical|Users may paste real 13-digit CNIC<br>numbers, passport numbers, phone<br>numbers, or OTPs into the search box.|Dual-layer protection: permanent warning banner<br>+ frontend & backend regex rejection (HTTP 400)<br>before LLM call or any DB/log write.|
|**C6**|False-Positive HTML<br>Hash Changes|Medium|Dynamic timestamps, CSRF tokens, or<br>page counters change raw HTML daily,<br>triggering unnecessary re-indexing.|Strip`<script>`,`<style>`,`<nav>`,`<footer>`, and<br>dynamic tags via BeautifulSoup; hash only<br>normalized main body text.|
|**C7**|Supabase Free-Tier 7-<br>Day Auto-Pause|Medium|Inactive Supabase free projects pause<br>automatically after 7 days, breaking live<br>demos.|Daily GitHub Actions check queries Supabase<br>every 24 hours, keeping the instance continuously<br>active.|
|**C8**|1-Week Scope Creep|High|Adding logins, Urdu voice, payment<br>portals, or extra departments will<br>prevent a working Day 7 launch.|Hard feature freeze after Day 1; defer all non-core<br>ideas to a documented v2 backlog.|



GovGuide Team Sprint Handbook  |  Qudrat Ullah • M. Noor Hassan • Parkha Zeb • Haris 

Page 10 of 11 

**GOVGUIDE MVP — DETACHABLE 4-MEMBER TEAM EXECUTION GUIDE** 

## **8. MVP Acceptance Criteria & Launch Sign-Off Checklist** 

The MVP is considered complete and ready for final presentation only when all ten verification checks below pass on the live production URLs: 

|**Check ID**|**Verification Criterion**|**Verification Method**|**Status**|
|---|---|---|---|
|**AC-01**|All 4 services (CNIC, Passport, Vehicle, Domicile) return step-by-<br>step guides & document checklists.|Live test across 24 queries (6 per<br>service)|[  ] Pass|
|**AC-02**|100% of answers include clickable official portal URLs and a<br>visible Last Verified date.|Automated response check + UI<br>audit|[  ] Pass|
|**AC-03**|Out-of-scope / unverified queries return safe fallback instead of<br>hallucinated instructions.|3 out-of-scope trap queries (e.g.,<br>visa/tax)|[  ] Pass|
|**AC-04**|Entering a 13-digit CNIC, passport number, or OTP is blocked on<br>both frontend and backend without logging.|UI + direct`POST /api/ask`<br>curl/pytest test|[  ] Pass|
|**AC-05**|Repeated identical query hits Supabase`query_cache`and returns<br>in < 500 ms.|Browser Network tab /`cached: true`<br>field|[  ] Pass|
|**AC-06**|Clicking Report Outdated Info stores a verified record in<br>Supabase`outdated_reports`.|UI submit + Supabase table<br>inspection|[  ] Pass|
|**AC-07**|Rate limiter blocks rapid burst (> 15 req/min) cleanly with HTTP<br>429 and user-friendly UI notice.|Automated burst script|[  ] Pass|
|**AC-08**|GitHub Actions daily change-detection workflow runs green and<br>preserves active chunks on simulated 403 error.|Manual`workflow_dispatch`<br>execution log|[  ] Pass|
|**AC-09**|Mobile layout (360px width) renders cleanly with zero horizontal<br>scroll or clipped buttons.|Chrome DevTools + physical<br>smartphone check|[  ] Pass|
|**AC-10**|Total monthly infrastructure spend across Vercel, Render,<br>Supabase, Qdrant, Gemini, and GitHub is $0.|Billing/tier verification across all 6<br>dashboards|[  ] Pass|



GovGuide Team Sprint Handbook  |  Qudrat Ullah • M. Noor Hassan • Parkha Zeb • Haris 

Page 11 of 11 

