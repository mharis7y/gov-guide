from __future__ import annotations

from typing import List, Literal, Optional
from pydantic import BaseModel, Field, field_validator


DepartmentSlug = Literal["nadra", "dgip_passport", "vehicle_traffic", "domicile"]
FrontendCategory = Literal["cnic", "passport", "vehicle", "domicile"]
ReportIssueType = Literal["fee_changed", "docs_changed", "broken_link", "drift_detected", "other"]


class ConditionalDoc(BaseModel):
    slot: str
    priority_1: str
    fallback: str


class StepDetail(BaseModel):
    step_number: int
    stage_title: str
    action: str
    required_docs: List[str] = Field(default_factory=list)
    conditional_alternatives: List[str] = Field(default_factory=list)


class Citation(BaseModel):
    title: str
    url: str
    chunk_id: Optional[str] = None


class FAQItem(BaseModel):
    question: str
    answer: str


class QueryRequest(BaseModel):
    query: str = Field(..., min_length=3, max_length=300)
    department: Optional[str] = None
    service_category: Optional[str] = None
    session_id: Optional[str] = Field(default=None, max_length=128)

    @field_validator("query")
    @classmethod
    def strip_query(cls, v: str) -> str:
        cleaned = " ".join(v.strip().split())
        if len(cleaned) < 3:
            raise ValueError("Query must contain at least 3 non-whitespace characters.")
        return cleaned


class LLMSynthesisPayload(BaseModel):
    """Strict JSON schema expected from Groq / Gemini / OpenRouter LLM synthesis."""

    answerable: bool = True
    eligibility: str = ""
    summary: str = ""
    steps: List[str] = Field(default_factory=list)
    step_details: List[StepDetail] = Field(default_factory=list)
    required_documents: List[str] = Field(default_factory=list)
    conditional_docs: List[ConditionalDoc] = Field(default_factory=list)
    fees_note: str = ""
    online_process: List[str] = Field(default_factory=list)
    related_faqs: List[FAQItem] = Field(default_factory=list)
    citations: List[Citation] = Field(default_factory=list)


class QueryResponse(BaseModel):
    found: bool
    department: Optional[DepartmentSlug] = None
    service_category: Optional[FrontendCategory] = None
    jurisdiction: str
    eligibility: str = ""
    summary: str
    steps: List[str] = Field(default_factory=list)
    step_details: List[StepDetail] = Field(default_factory=list)
    required_documents: List[str] = Field(default_factory=list)
    conditional_docs: List[ConditionalDoc] = Field(default_factory=list)
    fees_note: str = ""
    online_process: List[str] = Field(default_factory=list)
    related_faqs: List[FAQItem] = Field(default_factory=list)
    citations: List[Citation] = Field(default_factory=list)
    last_verified: str
    cached: bool = False
    provider_used: str = "groq"
    document_id: Optional[str] = None
    markdown_answer: str = ""


class OfficialSourceOut(BaseModel):
    service_category: FrontendCategory
    department: DepartmentSlug
    jurisdiction: str
    title: str
    url: str
    last_verified_at: str
    status: Literal["active", "scrape_warning"]


class SourcesResponse(BaseModel):
    sources: List[OfficialSourceOut]


class SearchHistoryItem(BaseModel):
    id: str
    department_slug: Optional[str] = None
    query_text: str
    response_json: dict
    created_at: str


class HistoryResponse(BaseModel):
    items: List[SearchHistoryItem]
    total: int


class ReportOutdatedRequest(BaseModel):
    department: Optional[str] = None
    service_category: Optional[str] = None
    document_id: Optional[str] = None
    query_text: str = Field(default="", max_length=300)
    reported_source_url: str = Field(default="", max_length=500)
    issue_type: ReportIssueType = "other"
    user_note: Optional[str] = Field(default=None, max_length=250)


class ReportOutdatedResponse(BaseModel):
    report_id: str
    status: Literal["received"] = "received"


class AdminTextUploadRequest(BaseModel):
    title: str = Field(..., min_length=3, max_length=200)
    source_url: str = Field(..., min_length=8, max_length=500)
    content: str = Field(..., min_length=20)
    effective_date: Optional[str] = None
    review_after: Optional[str] = None


class AdminReportPatchRequest(BaseModel):
    status: Literal["open", "resolved", "dismissed"]


class HealthResponse(BaseModel):
    status: Literal["ok", "degraded"]
    supabase: Literal["up", "down"]
    pgvector: Literal["up", "down"]
    active_sources: int
    llm_providers: dict
