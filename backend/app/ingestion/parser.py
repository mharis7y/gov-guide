from __future__ import annotations

import hashlib
import io
import re
from dataclasses import dataclass, field
from typing import Dict, List, Optional, Tuple

import httpx
from bs4 import BeautifulSoup
from pypdf import PdfReader


@dataclass
class ParsedDocument:
    title: str
    text: str
    content_hash: str
    source_url: str
    source_mode: str  # live_html | live_pdf | curated_md
    metadata: Dict[str, str] = field(default_factory=dict)


def compute_sha256(text: str) -> str:
    normalized = "\n".join(line.strip() for line in text.splitlines() if line.strip())
    return hashlib.sha256(normalized.encode("utf-8")).hexdigest()


def parse_frontmatter_markdown(raw_md: str, default_url: str = "") -> ParsedDocument:
    """Parse Markdown with optional YAML-like frontmatter into clean text + metadata."""
    meta: Dict[str, str] = {}
    body = raw_md

    if raw_md.startswith("---"):
        parts = raw_md.split("---", 2)
        if len(parts) == 3:
            fm_lines = parts[1].strip().splitlines()
            for line in fm_lines:
                if ":" in line:
                    k, v = line.split(":", 1)
                    meta[k.strip()] = v.strip()
            body = parts[2].strip()

    title = meta.get("source_title", "Official Government Guide")
    if title == "Official Government Guide":
        for line in body.splitlines():
            if line.startswith("# "):
                title = line[2:].strip()
                break

    source_url = meta.get("source_url", default_url)
    return ParsedDocument(
        title=title,
        text=body,
        content_hash=compute_sha256(body),
        source_url=source_url,
        source_mode="curated_md",
        metadata=meta,
    )


def parse_html(raw_html: str, source_url: str) -> ParsedDocument:
    """Strip navbars/scripts/footers and extract clean procedural text from HTML."""
    soup = BeautifulSoup(raw_html, "lxml")
    title = soup.title.string.strip() if soup.title and soup.title.string else source_url

    for tag in soup(["script", "style", "nav", "footer", "header", "aside", "noscript"]):
        tag.decompose()

    text = soup.get_text(separator="\n")
    lines = [re.sub(r"\s+", " ", ln).strip() for ln in text.splitlines()]
    cleaned = "\n".join(ln for ln in lines if ln)

    return ParsedDocument(
        title=title,
        text=cleaned,
        content_hash=compute_sha256(cleaned),
        source_url=source_url,
        source_mode="live_html",
    )


def parse_pdf_bytes(pdf_bytes: bytes, source_url: str, title: Optional[str] = None) -> ParsedDocument:
    """Extract text from PDF bytes using pypdf, stripping repeated page headers/footers."""
    reader = PdfReader(io.BytesIO(pdf_bytes))
    pages_text: List[str] = []
    for page in reader.pages:
        extracted = page.extract_text() or ""
        cleaned_lines = []
        for ln in extracted.splitlines():
            s = ln.strip()
            if not s:
                continue
            if re.match(r"^Page\s+\d+\s+of\s+\d+$", s, re.IGNORECASE):
                continue
            cleaned_lines.append(s)
        pages_text.append("\n".join(cleaned_lines))

    full_text = "\n\n".join(p for p in pages_text if p)
    doc_title = title or source_url.rsplit("/", 1)[-1] or "Official PDF Guide"
    return ParsedDocument(
        title=doc_title,
        text=full_text,
        content_hash=compute_sha256(full_text),
        source_url=source_url,
        source_mode="live_pdf",
    )


async def fetch_and_parse_url(url: str, timeout_seconds: float = 15.0) -> Tuple[Optional[ParsedDocument], Optional[str]]:
    """Fetch a live government URL (HTML or PDF) safely. Returns (doc, error_message)."""
    headers = {
        "User-Agent": "GovGuideBot/1.0 (+https://github.com/govguide; citizen-verification)"
    }
    try:
        async with httpx.AsyncClient(timeout=timeout_seconds, follow_redirects=True) as client:
            resp = await client.get(url, headers=headers)
        if resp.status_code >= 400:
            return None, f"HTTP {resp.status_code} from {url}"

        content_type = resp.headers.get("content-type", "").lower()
        if "application/pdf" in content_type or url.lower().endswith(".pdf"):
            return parse_pdf_bytes(resp.content, url), None
        return parse_html(resp.text, url), None
    except Exception as exc:
        return None, str(exc)
