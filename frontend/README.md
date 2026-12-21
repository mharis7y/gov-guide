# GovGuide Frontend (Next.js + Tailwind CSS + Motion)

Track C deliverable (**Haris — Frontend UI/UX & Citizen Experience Lead**) built against the frozen GovGuide MVP SRS (`Agents.md`).

## Quick Start (Standalone Mock Mode)

```bash
npm install
npm run dev
```

Open `http://localhost:3000`. By default, `NEXT_PUBLIC_API_MODE=mock` runs rich SRS-compliant mock fixtures for all 4 services (CNIC, Passport, Vehicle Registration, Domicile) plus a collapsible **QA Sim** pill at the bottom-right to preview:
- `Auto Match` (including session cache hits `< 500ms` on repeated questions)
- `Render Cold Start (5s)` (`NFR-01` progressive server wake-up state)
- `Safe Fallback (No Match)` (`FR-02` / `AC-03` anti-hallucination screen)
- `Rate Limit (429)` (`FR-09` / `AC-07` cooldown countdown)
- `Server Busy (503)`

## Connecting Qudrat's FastAPI Backend (Zero Code Changes)

1. Copy `.env.example` to `.env.local`:
   ```env
   NEXT_PUBLIC_API_MODE=live
   NEXT_PUBLIC_API_URL=http://localhost:8000
   ```
   *(Or set `NEXT_PUBLIC_API_URL=https://<your-render-service>.onrender.com` on Vercel.)*
2. Restart `npm run dev`. All calls in `src/lib/api.ts` (`POST /api/ask`, `GET /api/sources`, `POST /api/reports`, `GET /api/health`) automatically switch to live FastAPI requests and hide the Mock QA Simulator pill.

## Verification Scripts

```bash
npm test       # Unit tests for client PII regex guardrail & mock SRS contracts
npm run lint   # ESLint / Next.js checks
npm run build  # Production build verification (Vercel-ready)
```
