export type ServiceCategory = "cnic" | "passport" | "vehicle" | "domicile";

export type ReportIssueType =
  | "fee_changed"
  | "docs_changed"
  | "broken_link"
  | "other";

export interface Citation {
  title: string;
  url: string;
}

export interface AskRequest {
  query: string;
  service_category?: ServiceCategory;
}

export interface AskResponse {
  found: boolean;
  service_category: ServiceCategory | null;
  jurisdiction: string;
  summary: string;
  steps: string[];
  required_documents: string[];
  citations: Citation[];
  last_verified: string; // YYYY-MM-DD
  cached: boolean;
}

export interface OfficialSource {
  service_category: ServiceCategory;
  jurisdiction: string;
  title: string;
  url: string;
  last_verified_at: string;
  status: "active" | "scrape_warning";
}

export interface SourcesResponse {
  sources: OfficialSource[];
}

export interface ReportRequest {
  service_category: ServiceCategory;
  query_text: string;
  reported_source_url: string;
  issue_type: ReportIssueType;
  user_note?: string;
}

export interface ReportResponse {
  report_id: string;
  status: "received";
}

export interface HealthResponse {
  status: "ok" | "degraded";
  supabase: "up" | "down";
  qdrant: "up" | "down";
  active_sources: number;
}

export type SimulatedApiScenario =
  | "auto"
  | "cached"
  | "cold_start"
  | "not_found"
  | "rate_limit_429"
  | "server_error_503";
