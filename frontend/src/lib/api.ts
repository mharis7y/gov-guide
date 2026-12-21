import { MOCK_OFFICIAL_SOURCES, OUT_OF_SCOPE_FALLBACK, matchMockGuide } from "./mock-data";
import { scanForPII } from "./pii-guard";
import type {
  AskRequest,
  AskResponse,
  HealthResponse,
  ReportRequest,
  ReportResponse,
  SimulatedApiScenario,
  SourcesResponse,
} from "./types";

export class ApiError extends Error {
  status: number;
  retryAfterSeconds?: number;

  constructor(status: number, message: string, retryAfterSeconds?: number) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.retryAfterSeconds = retryAfterSeconds;
  }
}

export function getApiMode(): "mock" | "live" {
  const mode = process.env.NEXT_PUBLIC_API_MODE?.toLowerCase();
  if (mode === "live") return "live";
  return "mock";
}

export function getApiBaseUrl(): string {
  return (process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000").replace(
    /\/+$/,
    ""
  );
}

function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

// Local mock session cache so repeat queries visibly trigger `cached: true` (<500ms)
const mockSessionCache = new Map<string, AskResponse>();

function normalizeQueryKey(query: string, category?: string): string {
  const normalized = query
    .toLowerCase()
    .trim()
    .replace(/\s+/g, " ")
    .replace(/[?!.,]+$/g, "");
  return `${category || "all"}:${normalized}`;
}

export async function askGovGuide(
  payload: AskRequest,
  scenario: SimulatedApiScenario = "auto"
): Promise<AskResponse> {
  // Always enforce client PII guardrail before any network call
  const pii = scanForPII(payload.query);
  if (pii.blocked) {
    throw new ApiError(400, pii.reason || "Personal identifier detected.");
  }

  if (getApiMode() === "live") {
    const res = await fetch(`${getApiBaseUrl()}/api/ask`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });

    if (!res.ok) {
      let detail = "Unable to fetch verified guide right now.";
      try {
        const body = await res.json();
        detail = body.detail || body.message || detail;
      } catch {
        // Keep generic message
      }
      const retryHeader = res.headers.get("Retry-After");
      throw new ApiError(
        res.status,
        detail,
        retryHeader ? Number(retryHeader) : res.status === 429 ? 60 : undefined
      );
    }

    return (await res.json()) as AskResponse;
  }

  // --- MOCK MODE (100% SRS-compliant standalone behavior) ---
  if (scenario === "rate_limit_429") {
    await sleep(300);
    throw new ApiError(
      429,
      "Rate limit reached (15 requests/minute). Please wait a few seconds before sending another query.",
      30
    );
  }

  if (scenario === "server_error_503") {
    await sleep(400);
    throw new ApiError(
      503,
      "The grounded synthesis service is temporarily busy. Please try again in a moment."
    );
  }

  if (scenario === "not_found") {
    await sleep(550);
    return { ...OUT_OF_SCOPE_FALLBACK };
  }

  if (scenario === "cold_start") {
    // 5.2s delay crosses the 3.5s progressive cold-start banner threshold so Haris & Parkha can preview NFR-01 UX
    await sleep(5200);
    const matched = matchMockGuide(payload.query, payload.service_category);
    return { ...matched, cached: false };
  }

  const cacheKey = normalizeQueryKey(payload.query, payload.service_category);

  if (scenario === "cached" || mockSessionCache.has(cacheKey)) {
    await sleep(220);
    const hit =
      mockSessionCache.get(cacheKey) ||
      matchMockGuide(payload.query, payload.service_category);
    return { ...hit, cached: true };
  }

  await sleep(750);
  const result = matchMockGuide(payload.query, payload.service_category);
  if (result.found) {
    mockSessionCache.set(cacheKey, result);
  }
  return result;
}

export async function fetchOfficialSources(): Promise<SourcesResponse> {
  if (getApiMode() === "live") {
    const res = await fetch(`${getApiBaseUrl()}/api/sources`, {
      cache: "no-store",
    });
    if (!res.ok) {
      throw new ApiError(res.status, "Could not load official sources.");
    }
    return (await res.json()) as SourcesResponse;
  }

  await sleep(180);
  return { sources: MOCK_OFFICIAL_SOURCES };
}

export async function submitOutdatedReport(
  payload: ReportRequest
): Promise<ReportResponse> {
  if (payload.user_note) {
    const pii = scanForPII(payload.user_note);
    if (pii.blocked) {
      throw new ApiError(400, pii.reason || "Personal identifier detected in note.");
    }
  }

  if (getApiMode() === "live") {
    const res = await fetch(`${getApiBaseUrl()}/api/reports`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    if (!res.ok) {
      throw new ApiError(
        res.status,
        res.status === 429
          ? "Report limit reached (5/min). Please try again shortly."
          : "Could not submit your report right now."
      );
    }
    return (await res.json()) as ReportResponse;
  }

  await sleep(450);
  return {
    report_id: `rep_${Date.now().toString(36)}`,
    status: "received",
  };
}

export async function checkApiHealth(): Promise<HealthResponse> {
  if (getApiMode() === "live") {
    const res = await fetch(`${getApiBaseUrl()}/api/health`, {
      cache: "no-store",
    });
    if (!res.ok) {
      return { status: "degraded", supabase: "down", qdrant: "down", active_sources: 0 };
    }
    return (await res.json()) as HealthResponse;
  }

  return {
    status: "ok",
    supabase: "up",
    qdrant: "up",
    active_sources: MOCK_OFFICIAL_SOURCES.filter((s) => s.status === "active").length,
  };
}
