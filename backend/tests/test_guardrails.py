from fastapi.testclient import TestClient

from app.core.guardrails import scan_for_pii, verify_citations
from app.core.schemas import Citation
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
