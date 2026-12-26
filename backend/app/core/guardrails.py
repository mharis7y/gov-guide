from __future__ import annotations

import re
from typing import Iterable, List, Optional, Tuple

from fastapi import Request
from slowapi import Limiter
from slowapi.util import get_remote_address

from app.core.schemas import Citation


def client_ip_key(request: Request) -> str:
    """
    Rate-limit key = the visitor's IP.

    On Render the app sits behind proxies, so request.client.host can be a proxy address
    instead of the visitor. We prefer the headers the proxies add. These headers can be set
    by a client too, so this is good enough for a free MVP but is not abuse-proof.
    """
    cf_ip = request.headers.get("cf-connecting-ip", "").strip()
    if cf_ip:
        return cf_ip
    forwarded = request.headers.get("x-forwarded-for", "")
    first = forwarded.split(",")[0].strip()
    if first:
        return first
    return get_remote_address(request)


# Shared rate limiter instance (per client IP)
limiter = Limiter(key_func=client_ip_key)

# PII patterns per SRS FR-05 (CNIC, Passport, OTP). Same rules as frontend/src/lib/pii-guard.ts.
# CNIC: 5-7-1 digits, with dashes, spaces or nothing between the groups.
CNIC_DASHED_RE = re.compile(r"\b\d{5}\s*-?\s*\d{7}\s*-?\s*\d\b")
# Passport: 2 letters + 7 digits, any letter case.
PASSPORT_RE = re.compile(r"\b[A-Za-z]{2}\d{7}\b")
# Pakistani mobile numbers: 0300 1234567, 0300-1234567, +92 300 1234567, 0092300...
PHONE_RE = re.compile(r"(?<![\d])(?:\+92|0092|92|0)[\s-]?3\d{2}[\s-]?\d{7}(?!\d)")
OTP_RE = re.compile(r"\b(?:otp|pin|code|verification\s*code)\b[^\d]{0,12}\d{4,6}\b", re.IGNORECASE)


def scan_for_pii(text: str) -> Tuple[bool, Optional[str]]:
    """
    Detect sensitive personal identifiers (CNIC, Passport, OTP) in memory.
    Returns (is_blocked, reason). Never logs the matched PII value.
    """
    if not text:
        return False, None

    if CNIC_DASHED_RE.search(text):
        return (
            True,
            "Personal CNIC number detected. For your privacy, never enter your 13-digit CNIC number.",
        )
    if PASSPORT_RE.search(text):
        return (
            True,
            "Passport number pattern detected. For your privacy, do not enter personal passport numbers.",
        )
    if PHONE_RE.search(text):
        return (
            True,
            "Phone number detected. For your privacy, do not enter personal phone numbers.",
        )
    if OTP_RE.search(text):
        return (
            True,
            "OTP or verification code detected. Never share mobile OTPs or PINs.",
        )
    return False, None


def verify_citations(
    citations: Iterable[Citation],
    retrieved_chunks: List[dict],
) -> List[Citation]:
    """
    Stage 4 Citation Verification Gate:
    Keep ONLY citations whose source_url exists in the retrieved active chunks.
    If none match, synthesize verified citations directly from top retrieved chunks.
    """
    allowed_urls = {
        c.get("source_url", "").strip(): c.get("source_title", "Official Government Portal")
        for c in retrieved_chunks
        if c.get("source_url")
    }
    allowed_chunk_ids = {str(c.get("chunk_id", "")) for c in retrieved_chunks if c.get("chunk_id")}

    verified: List[Citation] = []
    seen_urls = set()

    for cit in citations:
        url = (cit.url or "").strip()
        if url in allowed_urls and url not in seen_urls:
            chunk_id = cit.chunk_id if cit.chunk_id in allowed_chunk_ids else None
            verified.append(
                Citation(
                    title=cit.title or allowed_urls[url],
                    url=url,
                    chunk_id=chunk_id,
                )
            )
            seen_urls.add(url)

    # Fallback: attach verified source URLs from retrieved chunks so NFR-03 (>= 1 citation) holds
    if not verified:
        for chunk in retrieved_chunks:
            url = (chunk.get("source_url") or "").strip()
            if url and url not in seen_urls:
                verified.append(
                    Citation(
                        title=chunk.get("source_title") or "Official Government Portal",
                        url=url,
                        chunk_id=str(chunk.get("chunk_id")) if chunk.get("chunk_id") else None,
                    )
                )
                seen_urls.add(url)

    return verified
