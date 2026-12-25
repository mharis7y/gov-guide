from __future__ import annotations

import re
import uuid
from dataclasses import dataclass, field
from typing import Dict, List, Optional


@dataclass
class GuideChunk:
    chunk_id: str
    doc_id: str
    department: str
    service_type: str
    jurisdiction: str
    section_title: str
    source_title: str
    source_url: str
    content_hash: str
    version: int
    status: str  # "active" | "superseded"
    effective_date: str
    last_verified: str
    volatility: str
    chunk_text: str
    conditional_docs: List[Dict[str, str]] = field(default_factory=list)

    def to_payload(self) -> dict:
        return {
            "chunk_id": self.chunk_id,
            "doc_id": self.doc_id,
            "department": self.department,
            "service_type": self.service_type,
            "jurisdiction": self.jurisdiction,
            "section_title": self.section_title,
            "source_title": self.source_title,
            "source_url": self.source_url,
            "content_hash": self.content_hash,
            "version": self.version,
            "status": self.status,
            "is_active": self.status == "active",
            "effective_date": self.effective_date,
            "last_verified": self.last_verified,
            "volatility": self.volatility,
            "chunk_text": self.chunk_text,
            "conditional_docs": self.conditional_docs,
        }


def _extract_conditional_docs(section_text: str) -> List[Dict[str, str]]:
    """Detect Priority 1 -> Fallback pairs in Markdown sections for deterministic checklists."""
    conditionals: List[Dict[str, str]] = []
    if "B-Form" in section_text or "CRC" in section_text:
        if "Birth Certificate" in section_text:
            conditionals.append(
                {
                    "slot": "Age / Birth Proof",
                    "priority_1": "NADRA B-Form (CRC)",
                    "fallback": "Official Computerised Birth Certificate",
                }
            )
    if "Father" in section_text and "Mother" in section_text and "Sibling" in section_text.title():
        conditionals.append(
            {
                "slot": "Family / Identity Reference",
                "priority_1": "Father or Mother's valid CNIC",
                "fallback": "Sibling (Brother/Sister) CNIC or Biometric Witness + Undertaking B",
            }
        )
    if "Father's Domicile" in section_text or "parents' domicile" in section_text.lower():
        conditionals.append(
            {
                "slot": "Parent / Family Domicile Proof",
                "priority_1": "Father's or Mother's CNIC + Father's Domicile",
                "fallback": "DC/CFC alternate residence proof guidelines",
            }
        )
    return conditionals


_SOURCE_LINE_RE = re.compile(r"^\s*(?:\*\*)?Sources?:(?:\*\*)?\s*(.+)$", re.IGNORECASE | re.MULTILINE)
_URL_RE = re.compile(r"https://[^\s<>\"')\]]+")


def _section_source_url(section_text: str, default_url: str) -> str:
    """Official source of ONE section: the first https link on its "Source:" / "Sources:" line.

    A guide can mix pages (for example fees from one page, steps from another, a federal tax
    from the FBR). Giving every chunk the guide's single URL made a citation point at a page
    that does not show the fact. Falls back to the guide's URL when the section has no link.
    """
    for line in _SOURCE_LINE_RE.finditer(section_text):
        found = _URL_RE.search(line.group(1))
        if found:
            url = found.group(0).rstrip(".,;:")
            if len(url) <= 500:
                return url
    return default_url


def _split_by_headings(text: str) -> List[tuple[str, str]]:
    """Split Markdown or plain text by ## / # headings."""
    sections: List[tuple[str, str]] = []
    current_title = "Overview"
    current_lines: List[str] = []

    for line in text.splitlines():
        heading_match = re.match(r"^(#{1,3})\s+(.+)$", line.strip())
        if heading_match:
            if current_lines:
                body = "\n".join(current_lines).strip()
                if body:
                    sections.append((current_title, body))
            current_title = heading_match.group(2).strip()
            current_lines = [line]
        else:
            current_lines.append(line)

    if current_lines:
        body = "\n".join(current_lines).strip()
        if body:
            sections.append((current_title, body))

    return sections or [("General Guide", text.strip())]


def chunk_document(
    *,
    doc_id: str,
    department: str,
    service_type: str,
    jurisdiction: str,
    source_title: str,
    source_url: str,
    content_hash: str,
    text: str,
    version: int = 1,
    status: str = "active",
    effective_date: str = "2026-12-25",
    last_verified: str = "2026-12-25",
    volatility: str = "static_rule",
    max_words: int = 350,
    overlap_words: int = 45,
) -> List[GuideChunk]:
    """
    Stage 1 Structure-Aware Ingestion:
    Split by procedure headings (~350-500 tokens, ~50-token overlap) while preserving
    parent department, service_type, section_title, source_url, and conditional_docs.
    """
    sections = _split_by_headings(text)
    chunks: List[GuideChunk] = []

    for section_title, section_body in sections:
        words = section_body.split()
        if not words:
            continue

        conditional_docs = _extract_conditional_docs(section_body)
        section_url = _section_source_url(section_body, source_url)

        if len(words) <= max_words:
            chunk_uuid = str(
                uuid.uuid5(uuid.NAMESPACE_URL, f"{doc_id}:v{version}:{section_title}:0")
            )
            chunks.append(
                GuideChunk(
                    chunk_id=chunk_uuid,
                    doc_id=doc_id,
                    department=department,
                    service_type=service_type,
                    jurisdiction=jurisdiction,
                    section_title=section_title,
                    source_title=source_title,
                    source_url=section_url,
                    content_hash=content_hash,
                    version=version,
                    status=status,
                    effective_date=effective_date,
                    last_verified=last_verified,
                    volatility=volatility,
                    chunk_text=section_body,
                    conditional_docs=conditional_docs,
                )
            )
            continue

        start = 0
        part_idx = 0
        step = max(50, max_words - overlap_words)
        while start < len(words):
            window = " ".join(words[start : start + max_words])
            chunk_uuid = str(
                uuid.uuid5(uuid.NAMESPACE_URL, f"{doc_id}:v{version}:{section_title}:{part_idx}")
            )
            chunks.append(
                GuideChunk(
                    chunk_id=chunk_uuid,
                    doc_id=doc_id,
                    department=department,
                    service_type=service_type,
                    jurisdiction=jurisdiction,
                    section_title=section_title,
                    source_title=source_title,
                    source_url=section_url,
                    content_hash=content_hash,
                    version=version,
                    status=status,
                    effective_date=effective_date,
                    last_verified=last_verified,
                    volatility=volatility,
                    chunk_text=window,
                    conditional_docs=conditional_docs,
                )
            )
            if start + max_words >= len(words):
                break
            start += step
            part_idx += 1

    return chunks
