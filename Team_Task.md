**STANDALONE TEAM EXECUTION GUIDE — 4-MEMBER SPRINT PLAYBOOK** 

# **GovGuide MVP — 4-Member Team Task Division & Execution Guide** 

Parallel 1-Week (7-Day) Ownership Tracks, Handoff Checkpoints, RACI Matrix & Daily Workflow 

|**Project**|GovGuide: Citizen Government Services Assistant (Minimal MVP)|
|---|---|
|**Sprint Window**|7 Days Total (Days 1–5 Core Build + Days 6–7 QA, Hardening & Launch)|
|**Group Members (4)**|Qudrat Ullah  |  Muhammad Noor Hassan  |  Haris  |  Parkha Zeb|
|**Companion Document**|GovGuide Minimal MVP Software Requirements Specification (SRS v1.0)|
|**Track Summary**|Qudrat: Project Setup, DBs, API & RAG  |  Noor: Data Ingestion & Cron  |  Haris:<br>Frontend UI/UX  |  Parkha: Integration, QA & Release|



**HOW TO USE THIS GUIDE:** This guide divides the GovGuide MVP into four parallel, non-overlapping ownership tracks so all four team members can execute simultaneously from Day 1 without blocking each other. Qudrat Ullah anchors overall project setup (GitHub repo, folder structure, API configuration, Supabase database, and Qdrant vector database) alongside the FastAPI RAG backend, while Muhammad Noor Hassan leads data ingestion/automation, Haris leads frontend UI/UX, and Parkha Zeb leads integration, QA testing, security verification, and release. 

**GOVGUIDE MVP — 4-MEMBER TEAM TASK DIVISION & EXECUTION GUIDE (REV 1.1)** 

## **1. Role Overview & Track Assignments** 

|**Member**|**Assigned Track & Role**|**Primary Ownership Scope**|**Primary Tools**|
|---|---|---|---|
|**Qudrat Ullah**|Track A — Project Setup,<br>Infrastructure, Backend API &<br>RAG Lead|Overall project setup (GitHub repository, monorepo<br>folder structure, branch rules, API configuration &<br>`.env.example`, Supabase PostgreSQL database & SQL<br>migrations, Qdrant Cloud vector database & indexes),<br>FastAPI REST endpoints, Gemini grounded synthesis,<br>cosine score gate, server PII regex filter,`slowapi`rate<br>limiter, query caching, Render deployment.|GitHub, Supabase SQL,<br>Qdrant Cloud, Python<br>3.11, FastAPI, Pydantic<br>v2, Gemini/Groq API,<br>Render|
|**Muhammad Noor**<br>**Hassan**|Track B — Data Engineering,<br>Ingestion & Automation Lead|Official URL/PDF curation for all 4 services (CNIC,<br>Passport, Vehicle, Domicile), curated Markdown fallbacks,<br>Python scraper & HTML/PDF text cleaner, SHA-256<br>change detection, semantic chunking, embedding &<br>atomic Qdrant upsert (`is_active`versioning), cache<br>invalidation hook, GitHub Actions daily cron workflow.|httpx, BeautifulSoup4,<br>pypdf, hashlib, Qdrant<br>Client, GitHub Actions|
|**Haris**|Track C — Frontend UI/UX &<br>Citizen Experience Lead|Mobile-first Next.js + Tailwind web app inside<br>`/frontend`, 4 service quick-select cards (with jurisdiction<br>badges), search bar, client PII warning banner & regex<br>pre-check, structured step cards, checkable Required<br>Documents list, clickable citations, Last Verified stamp,<br>Report Outdated modal, cold-start UX, Vercel<br>deployment.|Next.js, React,<br>TypeScript, Tailwind CSS,<br>Vercel|
|**Parkha Zeb**|Track D — Integration, QA<br>Testing, Security Verification<br>& Release Lead|OpenAPI contract verification, authoring & executing the<br>30-Query Golden QA Suite (anti-hallucination, PII<br>blocking, rate limits, cache hit speed, mobile UAT),<br>automated`pytest`guardrail suite, end-to-end<br>staging/live integration testing, bug triage,<br>`README.md`/setup docs, 5-minute demo script &`v1.0-`<br>`mvp`release.|Pytest,<br>Swagger/Postman,<br>Chrome<br>DevTools/Mobile QA,<br>GitHub Issues,<br>Documentation|



## **2. RACI Responsibility Matrix** 

R = Responsible (builds it)   |   A = Accountable (signs off)   |   C = Consulted   |   I = Informed 

|**Workstream / Deliverable**|**Qudrat Ullah**<br>**(Setup/Backend)**|**M. Noor Hassan**<br>**(Data/Cron)**|**Haris (Frontend)**|**Parkha Zeb**<br>**(QA/Release)**|
|---|---|---|---|---|
|**GitHub Repo, Folder Structure & Branch Rules**|R / A|C|C|C|
|**API Config, Frozen Contract &****`.env.example`**|R / A|C|C|C (Verify)|
|**Supabase Database & Qdrant Vector DB Setup**|R / A|C|I|I|
|**Official URL Audit & Curated Fallback Guides**|I|R / A|I|C|
|**Scraper, Text Cleaner & SHA-256 Re-Ingestion**|C|R / A|I|C|
|**FastAPI Endpoints, RAG Synthesis & Caching**|R / A|C|C|C|
|**Dual-Layer PII Guardrails (Client + Server)**|R (Server)|I|R (Client)|A (Test)|
|**Next.js UI, Checklists & Report Outdated**<br>**Modal**|C|I|R / A|C|
|**GitHub Actions Daily Change-Check Workflow**|C (Secrets)|R / A|I|C|
|**Cloud Deployment (Vercel + Render + CORS)**|R (Render)|C|R (Vercel)|A (Verify)|
|**30-Query QA Suite, Security Audit & Final**<br>**Demo**|C (Fixes)|C (Fixes)|C (Fixes)|R / A|



GovGuide Team Sprint Handbook  |  Qudrat Ullah • M. Noor Hassan • Haris • Parkha Zeb 

Page 2 of 5 

**GOVGUIDE MVP — 4-MEMBER TEAM TASK DIVISION & EXECUTION GUIDE (REV 1.1)** 

## **3. Individual Day-by-Day Execution Guides** 

### **3.1 Member 1: Qudrat Ullah — Project Setup, Infrastructure, Backend API & RAG Lead** 

|**Day**|**Assigned Tasks & Deliverables**|**Exit Check (Done When)**|
|---|---|---|
|**Day 1**|Create GitHub repository, monorepo folder structure (`/frontend`,`/backend`,<br>`/ingestion`,`/data`,`/supabase`,`.github/workflows`), branch rules,<br>`.env.example`, and frozen API config; provision Supabase PostgreSQL (run<br>`001_init_schema.sql`for all 4 tables) and Qdrant Cloud (`govguide_docs`, 768-<br>dim Cosine,`is_active`&`service_category`indexes); scaffold FastAPI +<br>`/api/health`.|All 4 members can push branches;<br>Supabase 4 tables & Qdrant collection are<br>live; local`uvicorn`serves`/docs`with<br>frozen schemas.|
|**Day 2**|Implement server-side PII regex filter (CNIC, Passport, OTP),`slowapi`IP rate limiter<br>(15 req/min), and Qdrant active-only (`is_active=true`) search client.|Unit tests block CNIC/Passport strings<br>with HTTP 400 and query Noor's indexed<br>active Qdrant chunks.|
|**Day 3**|Build`POST /api/ask`grounded RAG synthesizer (Gemini`temperature=0.0`, strict<br>JSON output, similarity threshold >= 0.45 safe fallback) + Groq fallback wrapper.|10 real test questions return verified steps,<br>checklists, official URLs, and Last Verified<br>date.|
|**Day 4**|Implement Supabase`query_cache`read/write (normalized SHA-256 key + hash-<br>bundle invalidation),`GET /api/sources`, and`POST /api/reports`.|Repeat query hits cache in < 500 ms;<br>outdated reports persist cleanly in<br>Supabase.|
|**Day 5**|Deploy FastAPI service to Render Free Tier, configure CORS allowlist for Haris's<br>Vercel URL, share repo secrets for GitHub Actions, verify memory stays < 250 MB.|Public Render`/api/health`returns 200<br>OK with Supabase & Qdrant connected.|
|**Day 6**|Resolve P0/P1 backend defects logged by Parkha (prompt edge cases, JSON<br>parsing resilience, timeout handling, Roman-Urdu phrasing).|Zero ungrounded answers or unhandled<br>500 errors across the 30-query QA suite.|
|**Day 7**|Pre-warm Supabase query cache for top 15 common questions per service, finalize<br>backend & infrastructure setup notes in`README.md`, support live demo.|Demo queries execute reliably with instant<br>cached + fresh live examples.|



### **3.2 Member 2: Muhammad Noor Hassan — Data Engineering, Ingestion & Automation Lead** 

|**Day**|**Assigned Tasks & Deliverables**|**Exit Check (Done When)**|
|---|---|---|
|**Day 1**|Research & audit official government URLs and PDFs for CNIC (NADRA), Passport<br>(DGIP), Vehicle Registration, and Domicile; lock one primary MVP jurisdiction for<br>Vehicle/Domicile; verify Supabase/Qdrant connection keys provided by Qudrat.|Verified source list (`sources.json`)<br>finalized and seeded into Qudrat's<br>`official_sources`table.|
|**Day 2**|Build`/ingestion`pipeline:`httpx`+`BeautifulSoup4`HTML cleaner +`pypdf`<br>extractor + curated Markdown fallbacks in`/data/verified_guides/`for bot-<br>blocked gov portals.|Clean normalized text extracted for all 4<br>services with zero<br>navbar/script/timestamp noise.|
|**Day 3**|Implement SHA-256 content diffing, semantic chunker (400–600 tokens, 80<br>overlap), Gemini`text-embedding-004`batch embedder, and atomic Qdrant<br>upsert (`is_active`cutover).|>= 40 verified active chunks indexed in<br>Qdrant with`source_url`,<br>`last_verified`, and`is_active=true`.|
|**Day 4**|Implement cache invalidation hook (purge`query_cache`rows when a service's<br>SHA-256 hash changes) and fail-safe error logging (`ingestion_logs`).|Simulated page edit updates hash,<br>deactivates old vectors, and preserves<br>active chunks if scrape returns 403.|
|**Day 5**|Create`.github/workflows/daily-check.yml`(`cron: '0 2 * * *'`+<br>`workflow_dispatch`), coordinate GitHub Secrets with Qudrat, and run live<br>workflow test.|GitHub Actions run completes green and<br>updates`last_checked_at`in Supabase.|
|**Day 6**|Refine chunk boundaries and add missing fee/document edge details discovered<br>during Parkha's 30-query QA audit; re-run ingestion.|Retrieval precision >= 90% on top-5<br>Qdrant results across all 4 domains.|
|**Day 7**|Verify Last Verified timestamps are current, document ingestion/cron runbook in<br>`README.md`, prepare backup data snapshot for demo.|Manual`workflow_dispatch`test passes<br>cleanly on demo morning.|



GovGuide Team Sprint Handbook  |  Qudrat Ullah • M. Noor Hassan • Haris • Parkha Zeb 

Page 3 of 5 

**GOVGUIDE MVP — 4-MEMBER TEAM TASK DIVISION & EXECUTION GUIDE (REV 1.1)** 

### **3.3 Member 3: Haris — Frontend UI/UX & Citizen Experience Lead** 

|**Day**|**Assigned Tasks & Deliverables**|**Exit Check (Done When)**|
|---|---|---|
|**Day 1**|Initialize Next.js (TypeScript + Tailwind CSS) inside Qudrat's`/frontend`folder;<br>design clean mobile-first wireframe and high-contrast accessible component<br>layout.|Local dev server renders responsive shell<br>with header, search bar, and PII safety<br>banner.|
|**Day 2**|Build 4 service quick-select cards (CNIC, Passport, Vehicle, Domicile with<br>jurisdiction badges), sample prompt chips, and client-side PII regex pre-check<br>warning.|Typing a 13-digit CNIC or passport pattern<br>shows immediate inline safety alert and<br>blocks submit.|
|**Day 3**|Build structured Answer View using frozen mocked API JSON: plain-language<br>summary, numbered step cards, checkable Required Documents checklist, clickable<br>official links, and Last Verified badge.|Mocked JSON renders cleanly at 360px<br>mobile and 1440px desktop widths.|
|**Day 4**|Integrate Qudrat's live FastAPI endpoints (`POST /api/ask`,`GET /api/sources`,<br>`POST /api/reports`); build one-click Report Outdated Info modal and friendly<br>Render cold-start loading state.|End-to-end query, safe fallback screen,<br>and outdated-info report submission work<br>against backend.|
|**Day 5**|Deploy frontend to Vercel Free Tier (`NEXT_PUBLIC_API_URL`pointed to Render),<br>verify HTTPS calls with Qudrat's CORS config, test zero-login flow on real<br>smartphone.|Public Vercel URL loads fast and<br>completes full citizen workflow on mobile<br>& desktop.|
|**Day 6**|Fix UI/UX bugs from Parkha's QA report (mobile overflow, checklist state reset<br>between queries, HTTP 429 rate-limit toasts, accessibility labels).|Zero layout clipping on 360px screens;<br>clean UX for rate-limit, cold-start, and no-<br>match states.|
|**Day 7**|Add simple Official Sources & Verification Dates drawer/page using`GET`<br>`/api/sources`, polish copywriting, and run final visual walkthrough.|Production Vercel build passes with zero<br>console errors.|



### **3.4 Member 4: Parkha Zeb — Integration, QA Testing, Security Verification & Release Lead** 

|**Day**|**Assigned Tasks & Deliverables**|**Exit Check (Done When)**|
|---|---|---|
|**Day 1**|Review & validate Qudrat's frozen API contract (`/api/ask`,`/api/sources`,<br>`/api/reports`,`/api/health`) and Supabase schema against SRS requirements;<br>set up GitHub issue labels (`P0/P1/P2`).|API contract & DB checklist signed off by<br>Day 1 EOD; QA tracking board ready.|
|**Day 2**|Author the 30-Query Golden QA Test Suite (6 per service + 3 out-of-scope traps +<br>3 PII injection tests) with expected official URLs and must-have checklist items.|Structured QA sheet<br>(`qa_test_cases.csv`) ready before<br>backend completes.|
|**Day 3**|Write automated`pytest`suite inside`/backend/tests`for guardrails (PII rejection<br>400, rate limit 429, missing citation rejection, health check) and validate<br>Swagger/OpenAPI schemas.|All backend unit/contract tests execute<br>cleanly in local`pytest`.|
|**Day 4**|Run first full local integration test connecting Haris's frontend, Qudrat's backend,<br>and Noor's seeded Qdrant/Supabase data; log and triage defects with severity<br>(`P0/P1/P2`).|Integration issue tracker populated and<br>assigned to track owners.|
|**Day 5**|Verify live cloud deployment (Vercel <-> Render <-> Supabase <-> Qdrant +<br>GitHub Actions), test CORS restrictions and cold-start behavior on mobile<br>cellular/Wi-Fi.|Live staging smoke test passes across all 4<br>API endpoints.|
|**Day 6**|Execute full 30-Query Golden QA Suite against live Vercel/Render URLs; verify zero<br>hallucinations, 100% citation compliance, cache hit speed (< 500 ms), outdated<br>report persistence, and mobile UAT.|QA Sign-Off Report shows 100% P0 pass<br>rate and zero security/PII leaks.|
|**Day 7**|Finalize root`README.md`, 1-page setup guide, 5-minute live demo script (normal<br>query, PII block, outdated report, GitHub Action log), and coordinate`v1.0-mvp`<br>release tag.|Team rehearses live demo smoothly;<br>release verified and ready for approval.|



GovGuide Team Sprint Handbook  |  Qudrat Ullah • M. Noor Hassan • Haris • Parkha Zeb 

Page 4 of 5 

**GOVGUIDE MVP — 4-MEMBER TEAM TASK DIVISION & EXECUTION GUIDE (REV 1.1)** 

## **4. Critical Cross-Member Handoff Checkpoints** 

|**Checkpoint**|**Timing**|**Producer -> Consumer**|**Required Artifact / Verification**|
|---|---|---|---|
|**H1: Setup & Contract**<br>**Freeze**|Day 1, 9:00 PM|Qudrat Ullah -> Noor, Haris &<br>Parkha|Live GitHub repo & folder structure,`.env.example`,<br>frozen API JSON schemas, provisioned Supabase 4<br>tables & Qdrant`govguide_docs`collection.|
|**H2: Seeded Vectors**|Day 2, 9:00 PM|M. Noor Hassan -> Qudrat<br>Ullah & Parkha|Qdrant`govguide_docs`populated with >= 40<br>verified active chunks across all 4 services + verified<br>`official_sources`rows.|
|**H3: Working API**|Day 3, 9:00 PM|Qudrat Ullah -> Haris & Parkha<br>Zeb|Running FastAPI backend returning grounded<br>JSON answers, safe fallbacks, and HTTP 400 PII<br>blocks.|
|**H4: Live Cloud**|Day 5, 6:00 PM|Qudrat + Haris + Noor ->|Public Vercel UI (Haris) wired to public Render API|
|**Staging**||Parkha Zeb|(Qudrat) + green GitHub Actions daily cron run<br>(Noor).|
|**H5: Release Go/No-**<br>**Go**|Day 6, 9:00 PM|Parkha Zeb -> Full Team|All 10 MVP acceptance criteria PASS; zero P0 bugs;<br>demo cache pre-warmed.|



**DAILY 15-MINUTE SYNC PROTOCOL & BLOCKER RULE:** Hold a strict 15-minute standup every evening (1. Completed today, 2. Building tomorrow, 3. Any blocker). Two-Hour Blocker Rule: If any member is stuck on a free-tier credential, scraping block, or deployment bug for more than 2 hours, escalate immediately in the group chat rather than waiting until the next day — in a 7-day sprint, silent blockers cause cascading delays. 

GovGuide Team Sprint Handbook  |  Qudrat Ullah • M. Noor Hassan • Haris • Parkha Zeb 

Page 5 of 5 

