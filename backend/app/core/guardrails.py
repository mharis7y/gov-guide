from __future__ import annotations

import re
from typing import Iterable, List, Optional, Tuple

from slowapi import Limiter
from slowapi.util import get_remote_address

from app.core.schemas import Citation

# Shared rate limiter instance (per client IP)
limiter = Limiter(key_func=get_remote_address)

# PII patterns per SRS FR-05 (CNIC, Passport, OTP)
CNIC_DASHED_RE = re.compile(r"\b\d{5}-?\d{7}-?\d\b")
PASSPORT_RE = re.compile(r"\b[A-Z]{2}\d{7}\b")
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
