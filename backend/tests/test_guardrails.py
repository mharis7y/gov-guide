from fastapi.testclient import TestClient

from app.api import citizen as citizen_api
from app.core.guardrails import scan_for_pii, verify_citations
from app.core.llm_router import strip_citation_markers
from app.core.schemas import Citation, LLMSynthesisPayload
from app.main import app


def test_pii_guardrail_blocks_cnic_passport_otp():
    blocked_cnic, _ = scan_for_pii("My CNIC is 17301-1234567-1 please check")
    assert blocked_cnic is True

    blocked_passport, _ = scan_for_pii("Check passport AB1234567")
    assert blocked_passport is True

    blocked_otp, _ = scan_for_pii("My OTP is 482910")
    assert blocked_otp is True

    ok, _ = scan_for_pii("How do I renew my expired CNIC at NADRA?")
    assert ok is False


def test_query_endpoint_rejects_pii_with_400():
    client = TestClient(app)
    res = client.post("/api/query", json={"query": "Renew CNIC 17301-1234567-1"})
    assert res.status_code == 400
    assert "CNIC" in res.json()["detail"]


def test_citation_verification_gate_strips_unknown_urls():
    chunks = [
        {
            "chunk_id": "c1",
            "source_title": "NADRA Official",
            "source_url": "https://www.nadra.gov.pk/identityDocument/cnic",
        }
    ]
    llm_citations = [
        Citation(title="Hallucinated Blog", url="https://fake-blog.example.com/cnic"),
        Citation(title="NADRA Official", url="https://www.nadra.gov.pk/identityDocument/cnic"),
    ]
    verified = verify_citations(llm_citations, chunks)
    assert len(verified) == 1
    assert verified[0].url == "https://www.nadra.gov.pk/identityDocument/cnic"


def test_strip_citation_markers_removes_bracket_tokens():
    raw = "Renew within one month after expiry 【5†a544dd57-1234】 at any NRC."
    assert strip_citation_markers(raw) == "Renew within one month after expiry at any NRC."


def test_off_topic_query_with_answerable_false_returns_not_found(monkeypatch):
    async def fake_retrieve(*args, **kwargs):
        return [
            {
                "chunk_id": "c1",
                "department": "dgip_passport",
                "source_title": "DGIP",
                "source_url": "https://dgip.gov.pk/eServices/online-passport.php",
                "last_verified": "2026-12-25",
                "chunk_text": "Passport info",
                "status": "active",
            }
        ]

    async def fake_synth(*args, **kwargs):
        return (
            LLMSynthesisPayload(
                answerable=False,
                summary="Weather queries are outside GovGuide scope.",
            ),
            "groq",
        )

    monkeypatch.setattr(citizen_api, "retrieve_active_chunks", fake_retrieve)
    monkeypatch.setattr(citizen_api, "synthesize_with_fallback", fake_synth)
    monkeypatch.setattr(citizen_api, "get_cached_response", lambda *a, **kw: None)

    client = TestClient(app)
    res = client.post("/api/query", json={"query": "What is the weather in Karachi today?"})
    assert res.status_code == 200
    body = res.json()
    assert body["found"] is False
    assert body["steps"] == []


def test_pii_guardrail_catches_lowercase_passport_spaced_cnic_and_phone():
    for text in [
        "passport ab1234567 fee",
        "my cnic 12345 1234567 1",
        "CNIC 12345 - 1234567 - 1",
        "call me on 03001234567",
        "0300-1234567",
        "+92 300 1234567",
    ]:
        blocked, _ = scan_for_pii(text)
        assert blocked is True, text


def test_pii_guardrail_does_not_block_normal_fee_and_number_questions():
    for text in [
        "What is the fee Rs 12500 for a 36 page 5 year passport?",
        "token tax for a 1600 cc car in 2026",
        "NADRA helpline 1777",
        "Section 231B rate 6% for 1801 to 2000 cc",
    ]:
        blocked, _ = scan_for_pii(text)
        assert blocked is False, text
