from __future__ import annotations

import json
import logging
import re
import time
from typing import List, Optional, Tuple

import httpx
from pydantic import ValidationError

from app.core.config import get_settings
from app.core.schemas import Citation, ConditionalDoc, LLMSynthesisPayload
from app.db.supabase_client import get_supabase_client

logger = logging.getLogger(__name__)

SYSTEM_PROMPT = """You are GovGuide, an authoritative Pakistani citizen government services assistant.
You MUST answer STRICTLY from the provided active official guide chunks. Never invent rules, fees, or URLs.

CRITICAL RULES:
1. Off-Topic / Unsupported Jurisdiction Check: If the citizen query is NOT about the provided Pakistani government procedures (e.g., weather, sports, coding, general chat) OR asks about an unsupported province (e.g., Punjab, Sindh, Balochistan vehicle or domicile when only Khyber Pakhtunkhwa is covered), set "answerable": false, leave steps and required_documents empty, and briefly explain why in summary.
2. Conditional Document Checklists: Always encode IF / ELSE fallback priority chains explicitly (e.g., B-Form (CRC) if available; otherwise Birth Certificate; Father/Mother CNIC; fallback to Sibling CNIC + Undertaking B if parents unavailable).
3. Fees & Timing Accuracy: Quote exact official fees and timing rules ONLY when explicitly stated in the provided chunks (for example, CNIC renewal may be applied for at any time, and no later than one month AFTER expiry). Never invent unverified fees; link the official portal URL.
4. Citations & Formatting: Every citation URL MUST come verbatim from the provided chunks' `source_url`. NEVER output internal bracket markers like 【5†...】 in any field.
5. Documents: put a document in "required_documents", "required_docs" or "conditional_docs" ONLY if the provided chunks name it for this service. Never add forms, certificates or affidavits from your own knowledge. If the chunks give no document list for this question, leave these lists empty and say in the summary that the person should confirm the documents with the office.
6. Do not mix taxes or fees from different sections. Use the section whose heading matches the question. For example, the advance tax paid when a vehicle is registered is a percent of the vehicle value, while the yearly federal tax collected with the token tax is a fixed rupee amount and a different tax. For a registration question, answer with the registration amounts only.
7. Output ONLY valid JSON matching this exact schema:
{
  "answerable": true,
  "eligibility": "One concise sentence citing the governing rule or age/status condition.",
  "summary": "2-3 sentence plain-language summary.",
  "steps": ["Step 1 short description", "Step 2 short description"],
  "step_details": [
    {
      "step_number": 1,
      "stage_title": "Token Acquisition",
      "action": "Obtain a Queue Token upon arrival.",
      "required_docs": ["Original CNIC or CRC"],
      "conditional_alternatives": ["Birth Certificate if CRC unavailable"]
    }
  ],
  "required_documents": ["Document 1 (or Fallback)", "Document 2"],
  "conditional_docs": [
    {"slot": "Age / Birth Proof", "priority_1": "NADRA B-Form (CRC)", "fallback": "Official Birth Certificate"}
  ],
  "fees_note": "Exact official fee summary from context + direct link to official fee schedule.",
  "online_process": ["Short online/mobile app self-service step"],
  "related_faqs": [{"question": "...", "answer": "..."}],
  "citations": [{"title": "...", "url": "https://...", "chunk_id": "..."}]
}"""


_MARKER_RE = re.compile(r"\s*【[^】]*】")


def strip_citation_markers(text: str) -> str:
    """Remove internal model citation markers like 【5†a544dd57...】 before showing to users."""
    if not text:
        return ""
    return _MARKER_RE.sub("", text).strip()


def sanitize_synthesis_payload(payload: LLMSynthesisPayload) -> LLMSynthesisPayload:
    """Clean all string fields of a synthesized payload from internal model markers."""
    payload.eligibility = strip_citation_markers(payload.eligibility)
    payload.summary = strip_citation_markers(payload.summary)
    payload.fees_note = strip_citation_markers(payload.fees_note)
    payload.steps = [strip_citation_markers(s) for s in payload.steps]
    payload.required_documents = [strip_citation_markers(d) for d in payload.required_documents]
    payload.online_process = [strip_citation_markers(o) for o in payload.online_process]
    for sd in payload.step_details:
        sd.stage_title = strip_citation_markers(sd.stage_title)
        sd.action = strip_citation_markers(sd.action)
        sd.required_docs = [strip_citation_markers(d) for d in sd.required_docs]
        sd.conditional_alternatives = [strip_citation_markers(a) for a in sd.conditional_alternatives]
    for cd in payload.conditional_docs:
        cd.slot = strip_citation_markers(cd.slot)
        cd.priority_1 = strip_citation_markers(cd.priority_1)
        cd.fallback = strip_citation_markers(cd.fallback)
    for faq in payload.related_faqs:
        faq.question = strip_citation_markers(faq.question)
        faq.answer = strip_citation_markers(faq.answer)
    return payload


def _log_llm_event(
    provider: str,
    event_type: str,
    latency_ms: int,
    error_detail: Optional[str] = None,
) -> None:
    """Record LLM router health events in Supabase llm_events (best-effort)."""
    sb = get_supabase_client()
    if sb is None:
        return
    try:
        sb.table("llm_events").insert(
            {
                "provider": provider,
                "event_type": event_type,
                "latency_ms": latency_ms,
                "error_detail": (error_detail or "")[:500] or None,
            }
        ).execute()
    except Exception as exc:
        logger.debug("Failed to log llm_event: %s", exc)


def _build_user_prompt(query: str, chunks: List[dict]) -> str:
    context_blocks = []
    for idx, chunk in enumerate(chunks, start=1):
        cond = chunk.get("conditional_docs") or []
        cond_str = json.dumps(cond) if cond else "[]"
        context_blocks.append(
            f"[Chunk {idx} | chunk_id={chunk.get('chunk_id')} | dept={chunk.get('department')} | "
            f"section={chunk.get('section_title')} | source_title={chunk.get('source_title')} | "
            f"source_url={chunk.get('source_url')} | last_verified={chunk.get('last_verified')} | "
            f"conditional_docs={cond_str}]\n{chunk.get('chunk_text', '')}"
        )
    joined_context = "\n\n---\n\n".join(context_blocks)
    return f"CITIZEN QUERY: {query}\n\nVERIFIED OFFICIAL CONTEXT CHUNKS:\n{joined_context}"


def _extract_json_text(raw: str) -> str:
    text = raw.strip()
    if text.startswith("```"):
        lines = text.splitlines()
        if lines and lines[0].startswith("```"):
            lines = lines[1:]
        if lines and lines[-1].strip() == "```":
            lines = lines[:-1]
        text = "\n".join(lines).strip()
    return text


async def _call_groq(user_prompt: str) -> LLMSynthesisPayload:
    settings = get_settings()
    if not settings.groq_api_key:
        raise RuntimeError("GROQ_API_KEY not configured")

    url = "https://api.groq.com/openai/v1/chat/completions"
    headers = {
        "Authorization": f"Bearer {settings.groq_api_key}",
        "Content-Type": "application/json",
    }
    body = {
        "model": settings.groq_model,
        "temperature": 0.0,
        "response_format": {"type": "json_object"},
        "messages": [
            {"role": "system", "content": SYSTEM_PROMPT},
            {"role": "user", "content": user_prompt},
        ],
    }

    async with httpx.AsyncClient(timeout=settings.groq_timeout_seconds) as client:
        resp = await client.post(url, headers=headers, json=body)

    if resp.status_code == 429:
        raise httpx.HTTPStatusError("Groq 429 rate limit", request=resp.request, response=resp)
    if resp.status_code >= 500:
        raise httpx.HTTPStatusError(f"Groq {resp.status_code}", request=resp.request, response=resp)
    resp.raise_for_status()

    data = resp.json()
    content = data["choices"][0]["message"]["content"]
    parsed = json.loads(_extract_json_text(content))
    return LLMSynthesisPayload.model_validate(parsed)


async def _call_gemini(user_prompt: str) -> LLMSynthesisPayload:
    settings = get_settings()
    if not settings.gemini_api_key:
        raise RuntimeError("GEMINI_API_KEY not configured")

    if settings.gemini_use_interactions:
        url = "https://generativelanguage.googleapis.com/v1beta/interactions"
        headers = {
            "Content-Type": "application/json",
            "x-goog-api-key": settings.gemini_api_key,
        }
        body = {
            "model": settings.gemini_model,
            "input": f"{SYSTEM_PROMPT}\n\n{user_prompt}\n\nReturn ONLY valid JSON.",
        }
        async with httpx.AsyncClient(timeout=settings.gemini_timeout_seconds) as client:
            resp = await client.post(url, headers=headers, json=body)

        if resp.status_code == 429 or resp.status_code >= 500:
            raise httpx.HTTPStatusError(
                f"Gemini {resp.status_code}", request=resp.request, response=resp
            )
        resp.raise_for_status()
        data = resp.json()
        # Interactions API returns outputs[].text or candidates
        outputs = data.get("outputs") or []
        if outputs and isinstance(outputs[-1], dict) and outputs[-1].get("text"):
            content = outputs[-1]["text"]
        elif data.get("text"):
            content = data["text"]
        else:
            content = data["candidates"][0]["content"]["parts"][0]["text"]
        parsed = json.loads(_extract_json_text(content))
        return LLMSynthesisPayload.model_validate(parsed)

    url = (
        f"https://generativelanguage.googleapis.com/v1beta/models/"
        f"{settings.gemini_model}:generateContent"
    )
    headers = {"Content-Type": "application/json", "x-goog-api-key": settings.gemini_api_key}
    body = {
        "systemInstruction": {"parts": [{"text": SYSTEM_PROMPT}]},
        "contents": [{"role": "user", "parts": [{"text": user_prompt}]}],
        "generationConfig": {
            "temperature": 0.0,
            "responseMimeType": "application/json",
        },
    }

    async with httpx.AsyncClient(timeout=settings.gemini_timeout_seconds) as client:
        resp = await client.post(url, headers=headers, json=body)

    if resp.status_code == 429 or resp.status_code >= 500:
        raise httpx.HTTPStatusError(
            f"Gemini {resp.status_code}", request=resp.request, response=resp
        )
    resp.raise_for_status()

    data = resp.json()
    content = data["candidates"][0]["content"]["parts"][0]["text"]
    parsed = json.loads(_extract_json_text(content))
    return LLMSynthesisPayload.model_validate(parsed)


async def _call_openrouter(user_prompt: str) -> LLMSynthesisPayload:
    settings = get_settings()
    if not settings.openrouter_api_key:
        raise RuntimeError("OPENROUTER_API_KEY not configured")

    url = "https://openrouter.ai/api/v1/chat/completions"
    headers = {
        "Authorization": f"Bearer {settings.openrouter_api_key}",
        "Content-Type": "application/json",
        "HTTP-Referer": "https://govguide.pk",
        "X-Title": "GovGuide RAG",
    }
    body = {
        "model": settings.openrouter_model,
        "temperature": 0.0,
        "messages": [
            {"role": "system", "content": SYSTEM_PROMPT},
            {"role": "user", "content": user_prompt},
        ],
    }

    async with httpx.AsyncClient(timeout=settings.openrouter_timeout_seconds) as client:
        resp = await client.post(url, headers=headers, json=body)

    if resp.status_code == 429 or resp.status_code >= 500:
        raise httpx.HTTPStatusError(
            f"OpenRouter {resp.status_code}", request=resp.request, response=resp
        )
    resp.raise_for_status()

    data = resp.json()
    content = data["choices"][0]["message"]["content"]
    parsed = json.loads(_extract_json_text(content))
    return LLMSynthesisPayload.model_validate(parsed)


def _build_excerpt_fallback(query: str, chunks: List[dict]) -> LLMSynthesisPayload:
    """Graceful degradation when both Groq and Gemini are unavailable."""
    steps = []
    citations: List[Citation] = []
    conditional_docs: List[ConditionalDoc] = []
    seen_urls = set()

    for chunk in chunks[:3]:
        section = chunk.get("section_title") or "Official Guide Excerpt"
        excerpt = " ".join((chunk.get("chunk_text") or "").split())[:320]
        steps.append(f"{section}: {excerpt}...")
        url = chunk.get("source_url") or ""
        if url and url not in seen_urls:
            citations.append(
                Citation(
                    title=chunk.get("source_title") or "Official Portal",
                    url=url,
                    chunk_id=str(chunk.get("chunk_id")) if chunk.get("chunk_id") else None,
                )
            )
            seen_urls.add(url)
        for cond in chunk.get("conditional_docs") or []:
            if isinstance(cond, dict) and cond.get("slot"):
                conditional_docs.append(
                    ConditionalDoc(
                        slot=cond["slot"],
                        priority_1=cond.get("priority_1", ""),
                        fallback=cond.get("fallback", ""),
                    )
                )

    return LLMSynthesisPayload(
        eligibility="AI synthesis is temporarily busy. Showing verified official guide excerpts directly.",
        summary=(
            f"Verified official excerpts for '{query}'. "
            "Please review the official portal links below for complete instructions."
        ),
        steps=steps,
        required_documents=[
            f"{c.slot}: {c.priority_1} (Fallback: {c.fallback})" for c in conditional_docs
        ],
        conditional_docs=conditional_docs,
        fees_note="Refer to the linked official government portal for current fee schedules.",
        citations=citations,
    )


async def synthesize_with_fallback(
    query: str,
    chunks: List[dict],
) -> Tuple[LLMSynthesisPayload, str]:
    """
    Multi-provider LLM Router:
    1. Attempt Groq (12s timeout)
    2. On 429 / 5xx / timeout / invalid JSON schema -> log to llm_events & retry Gemini (15s)
    3. If both fail -> Graceful Degradation excerpt cards
    """
    user_prompt = _build_user_prompt(query, chunks)

    # Attempt 1: Groq
    start_groq = time.perf_counter()
    try:
        payload = sanitize_synthesis_payload(await _call_groq(user_prompt))
        latency = int((time.perf_counter() - start_groq) * 1000)
        _log_llm_event("groq", "success", latency)
        return payload, "groq"
    except httpx.HTTPStatusError as exc:
        latency = int((time.perf_counter() - start_groq) * 1000)
        ev_type = "429_fallback" if exc.response.status_code == 429 else "error"
        _log_llm_event("groq", ev_type, latency, str(exc))
        logger.warning("Groq failed (%s), falling back to Gemini: %s", ev_type, exc)
    except httpx.TimeoutException as exc:
        latency = int((time.perf_counter() - start_groq) * 1000)
        _log_llm_event("groq", "timeout", latency, str(exc))
        logger.warning("Groq timed out, falling back to Gemini")
    except (json.JSONDecodeError, ValidationError, KeyError) as exc:
        latency = int((time.perf_counter() - start_groq) * 1000)
        _log_llm_event("groq", "schema_error", latency, str(exc))
        logger.warning("Groq returned invalid schema, falling back to Gemini: %s", exc)
    except Exception as exc:
        latency = int((time.perf_counter() - start_groq) * 1000)
        _log_llm_event("groq", "error", latency, str(exc))
        logger.warning("Groq unavailable, falling back to Gemini: %s", exc)

    # Attempt 2: Google Gemini
    start_gem = time.perf_counter()
    try:
        payload = sanitize_synthesis_payload(await _call_gemini(user_prompt))
        latency = int((time.perf_counter() - start_gem) * 1000)
        _log_llm_event("gemini", "success", latency)
        return payload, "gemini"
    except httpx.HTTPStatusError as exc:
        latency = int((time.perf_counter() - start_gem) * 1000)
        ev_type = "429_fallback" if exc.response.status_code == 429 else "error"
        _log_llm_event("gemini", ev_type, latency, str(exc))
        logger.warning("Gemini failed (%s), falling back to OpenRouter: %s", ev_type, exc)
    except httpx.TimeoutException as exc:
        latency = int((time.perf_counter() - start_gem) * 1000)
        _log_llm_event("gemini", "timeout", latency, str(exc))
        logger.warning("Gemini timed out, falling back to OpenRouter: %s", exc)
    except Exception as exc:
        latency = int((time.perf_counter() - start_gem) * 1000)
        _log_llm_event("gemini", "error", latency, str(exc))
        logger.warning("Gemini failed, falling back to OpenRouter: %s", exc)

    # Attempt 3: OpenRouter (Free Tier)
    start_or = time.perf_counter()
    try:
        payload = sanitize_synthesis_payload(await _call_openrouter(user_prompt))
        latency = int((time.perf_counter() - start_or) * 1000)
        _log_llm_event("openrouter", "success", latency)
        return payload, "openrouter"
    except httpx.TimeoutException as exc:
        latency = int((time.perf_counter() - start_or) * 1000)
        _log_llm_event("openrouter", "timeout", latency, str(exc))
        logger.error("OpenRouter timed out: %s", exc)
    except Exception as exc:
        latency = int((time.perf_counter() - start_or) * 1000)
        _log_llm_event("openrouter", "error", latency, str(exc))
        logger.error("OpenRouter failed: %s", exc)

    # Attempt 4: Graceful Degradation
    _log_llm_event("fallback", "success", 0, "Returned direct cited excerpts")
    return _build_excerpt_fallback(query, chunks), "fallback"


def render_markdown_answer(
    payload: LLMSynthesisPayload,
    citations: List[Citation],
    last_verified: str,
) -> str:
    """Render the exact 7-section Markdown hierarchy from Knowledge Base Section 7."""
    lines = [
        "### Eligibility",
        payload.eligibility or "Check official eligibility rules below.",
        "",
        "### Requirements (with OR fallback conditions)",
    ]
    if payload.conditional_docs:
        for cond in payload.conditional_docs:
            lines.append(f"- **{cond.slot}**: {cond.priority_1} **OR** {cond.fallback}")
    for doc in payload.required_documents:
        lines.append(f"- {doc}")

    lines.extend(["", "### Fees & Processing Time"])
    lines.append(payload.fees_note or "Refer to the official portal link below.")

    lines.extend(["", "### Step-by-Step Process (In-Office)"])
    if payload.step_details:
        for s in payload.step_details:
            lines.append(f"{s.step_number}. **{s.stage_title}**: {s.action}")
    else:
        for idx, step in enumerate(payload.steps, start=1):
            lines.append(f"{idx}. {step}")

    if payload.online_process:
        lines.extend(["", "### Step-by-Step Process (Online / Mobile App)"])
        for item in payload.online_process:
            lines.append(f"- {item}")

    lines.extend(["", "### Source & Last Verified"])
    for cit in citations:
        lines.append(f"- [{cit.title}]({cit.url}) — Last Verified: `{last_verified}`")

    if payload.related_faqs:
        lines.extend(["", "### Related FAQs"])
        for faq in payload.related_faqs:
            lines.append(f"- **Q: {faq.question}** {faq.answer}")

    return "\n".join(lines)
