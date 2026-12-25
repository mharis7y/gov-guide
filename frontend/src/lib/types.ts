export type ServiceCategory = "cnic" | "passport" | "vehicle" | "domicile";

export type DepartmentSlug =
  | "nadra"
  | "dgip_passport"
  | "vehicle_traffic"
  | "domicile";

export type ReportIssueType =
  | "fee_changed"
  | "docs_changed"
  | "broken_link"
  | "drift_detected"
  | "other";

export interface Citation {
  title: string;
  url: string;
  chunk_id?: string | null;
}

export interface ConditionalDoc {
  slot: string;
  priority_1: string;
  fallback: string;
}

export interface StepDetail {
  step_number: number;
  stage_title: string;
  action: string;
  required_docs: string[];
  conditional_alternatives: string[];
}

export interface FAQItem {
  question: string;
  answer: string;
}

export interface AskRequest {
  query: string;
  service_category?: ServiceCategory;
  department?: DepartmentSlug;
  session_id?: string;
}

export interface AskResponse {
  found: boolean;
  department?: DepartmentSlug | null;
  service_category: ServiceCategory | null;
  jurisdiction: string;
  eligibility?: string;
  summary: string;
  steps: string[];
  step_details?: StepDetail[];
  required_documents: string[];
  conditional_docs?: ConditionalDoc[];
  fees_note?: string;
  online_process?: string[];
  related_faqs?: FAQItem[];
  citations: Citation[];
  last_verified: string; // YYYY-MM-DD
  cached: boolean;
  provider_used?: string;
  document_id?: string | null;
  markdown_answer?: string;
}

export interface OfficialSource {
  service_category: ServiceCategory;
  department?: DepartmentSlug;
  jurisdiction: string;
  title: string;
  url: string;
  last_verified_at: string;
  status: "active" | "scrape_warning";
}

export interface SourcesResponse {
  sources: OfficialSource[];
}

export interface SearchHistoryItem {
  id: string;
  department_slug?: string | null;
  query_text: string;
  response_json: AskResponse;
  created_at: string;
}

export interface ChatTurn {
  id: string;
  query: string;
  response: AskResponse;
}

export interface ChatThread {
  id: string;
  title: string;
  department_slug?: string | null;
  updated_at: string;
  turns: ChatTurn[];
}

export interface HistoryResponse {
  items: SearchHistoryItem[];
  total: number;
}

export interface ReportRequest {
  service_category: ServiceCategory;
  department?: DepartmentSlug;
  document_id?: string | null;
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
  pgvector: "up" | "down";
  active_sources: number;
  llm_providers?: {
    groq_configured: boolean;
    gemini_configured: boolean;
    openrouter_configured: boolean;
  };
}

export interface AdminDocRecord {
  id: string;
  department_slug: DepartmentSlug;
  title: string;
  source_url: string;
  source_mode: string;
  content_hash: string;
  version: number;
  status: "active" | "superseded";
  last_verified_at: string;
  last_checked_at: string;
}

export interface AdminReportRecord {
  id: string;
  department_slug: string;
  query_text?: string | null;
  reported_source_url?: string | null;
  issue_type: ReportIssueType;
  user_note?: string | null;
  status: "open" | "resolved" | "dismissed";
  created_at: string;
}

export interface AdminStats {
  active_docs: number;
  superseded_docs: number;
  open_reports: number;
  cached_queries: number;
  llm_events: {
    groq: number;
    gemini: number;
    openrouter: number;
    fallback: number;
  };
  health?: {
    database: "up" | "down";
    pgvector: "up" | "down";
    latency_ms: number;
    active_chunks: number;
    total_chunks: number;
    history_rows: number;
    estimated_mb: number;
    free_tier_limit_mb: number;
    render_hook_configured: boolean;
  };
}

export type SimulatedApiScenario =
  | "auto"
  | "cached"
  | "cold_start"
  | "not_found"
  | "rate_limit_429"
  | "server_error_503";
