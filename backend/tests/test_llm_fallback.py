import httpx
import pytest

from app.core import llm_router
from app.core.schemas import Citation, LLMSynthesisPayload


@pytest.mark.asyncio
async def test_groq_429_falls_back_to_gemini(monkeypatch):
    """Simulates Groq HTTP 429 and verifies seamless failover to Gemini with valid citations."""
    chunks = [
        {
            "chunk_id": "chunk-1",
            "department": "nadra",
            "section_title": "Fresh CNIC at NRC",
            "source_title": "NADRA Official Guide",
            "source_url": "https://www.nadra.gov.pk/identityDocument/cnic",
            "last_verified": "2026-12-25",
            "chunk_text": "Bring B-Form (CRC) or Birth Certificate and parent CNIC.",
            "conditional_docs": [
                {
                    "slot": "Age / Birth Proof",
                    "priority_1": "NADRA B-Form (CRC)",
                    "fallback": "Official Birth Certificate",
                }
            ],
        }
    ]

    async def fake_groq(_prompt: str):
        req = httpx.Request("POST", "https://api.groq.com/openai/v1/chat/completions")
        resp = httpx.Response(429, request=req)
        raise httpx.HTTPStatusError("429 Too Many Requests", request=req, response=resp)

    async def fake_gemini(_prompt: str) -> LLMSynthesisPayload:
        return LLMSynthesisPayload(
            eligibility="Pakistani citizens aged 18+.",
            summary="Visit NRC with B-Form (or Birth Certificate) and parent CNIC.",
            steps=["Acquire token", "Biometric capture", "Data entry"],
            required_documents=["NADRA B-Form (CRC) or Birth Certificate", "Parent CNIC"],
            citations=[
                Citation(
                    title="NADRA Official Guide",
                    url="https://www.nadra.gov.pk/identityDocument/cnic",
                    chunk_id="chunk-1",
                )
            ],
        )

    events = []
    monkeypatch.setattr(llm_router, "_call_groq", fake_groq)
    monkeypatch.setattr(llm_router, "_call_gemini", fake_gemini)
    monkeypatch.setattr(
        llm_router,
        "_log_llm_event",
        lambda provider, event_type, latency_ms, error_detail=None: events.append(
            (provider, event_type)
        ),
    )

    payload, provider = await llm_router.synthesize_with_fallback(
        "How do I apply for a fresh CNIC?", chunks
    )

    assert provider == "gemini"
    assert len(payload.citations) == 1
    assert payload.citations[0].url == "https://www.nadra.gov.pk/identityDocument/cnic"
    assert ("groq", "429_fallback") in events
    assert ("gemini", "success") in events


@pytest.mark.asyncio
async def test_both_providers_fail_returns_excerpt_fallback(monkeypatch):
    """When both Groq and Gemini fail, graceful degradation returns direct cited excerpts."""
    chunks = [
        {
            "chunk_id": "chunk-2",
            "department": "dgip_passport",
            "section_title": "Online Passport Renewal",
            "source_title": "DGIP Official Portal",
            "source_url": "https://dgip.gov.pk/eServices/online-passport.php",
            "last_verified": "2026-12-25",
            "chunk_text": "Apply online via DGIP e-Services for MRP renewal.",
            "conditional_docs": [],
        }
    ]

    async def fail_provider(_prompt: str):
        raise RuntimeError("Service unavailable")

    monkeypatch.setattr(llm_router, "_call_groq", fail_provider)
    monkeypatch.setattr(llm_router, "_call_gemini", fail_provider)
    monkeypatch.setattr(llm_router, "_call_openrouter", fail_provider)
    monkeypatch.setattr(llm_router, "_log_llm_event", lambda *args, **kwargs: None)

    payload, provider = await llm_router.synthesize_with_fallback("Renew passport", chunks)

    assert provider == "fallback"
    assert len(payload.steps) == 1
    assert payload.citations[0].url == "https://dgip.gov.pk/eServices/online-passport.php"


@pytest.mark.asyncio
async def test_groq_and_gemini_fail_falls_back_to_openrouter(monkeypatch):
    """When Groq and Gemini hit limits, OpenRouter free tier serves the grounded response."""
    chunks = [
        {
            "chunk_id": "chunk-3",
            "department": "domicile",
            "section_title": "KP Domicile",
            "source_title": "KP E-Domicile",
            "source_url": "https://pmru.kp.gov.pk/e-domicile.php",
            "last_verified": "2026-12-25",
            "chunk_text": "Apply via CFC or KP E-Domicile.",
            "conditional_docs": [],
        }
    ]

    async def fail_429(_prompt: str):
        req = httpx.Request("POST", "https://example.com")
        resp = httpx.Response(429, request=req)
        raise httpx.HTTPStatusError("429", request=req, response=resp)

    async def fake_openrouter(_prompt: str) -> LLMSynthesisPayload:
        return LLMSynthesisPayload(
            eligibility="KP residents.",
            summary="Apply at your district CFC or KP E-Domicile portal.",
            steps=["Review checklist", "Submit application"],
            required_documents=["Valid CNIC", "Residence verification"],
            citations=[
                Citation(
                    title="KP E-Domicile",
                    url="https://pmru.kp.gov.pk/e-domicile.php",
                    chunk_id="chunk-3",
                )
            ],
        )

    monkeypatch.setattr(llm_router, "_call_groq", fail_429)
    monkeypatch.setattr(llm_router, "_call_gemini", fail_429)
    monkeypatch.setattr(llm_router, "_call_openrouter", fake_openrouter)
    monkeypatch.setattr(llm_router, "_log_llm_event", lambda *args, **kwargs: None)

    payload, provider = await llm_router.synthesize_with_fallback("How to get KP domicile?", chunks)
    assert provider == "openrouter"
    assert payload.citations[0].url == "https://pmru.kp.gov.pk/e-domicile.php"
