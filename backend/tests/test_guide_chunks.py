"""The real guides must reach the search in whole pieces: no table or section cut in the middle.

A section longer than the chunk limit is cut into windows (and the windows lose their line breaks).
A rate table cut that way can hide the row a citizen needs: the 1,600 cc advance tax row was in
the second half of section 3.3 and the answer was built from the first half.
"""
import pytest

from app.core.config import ROOT_DIR
from app.ingestion.chunker import _split_by_headings, chunk_document
from app.ingestion.parser import parse_frontmatter_markdown
from app.retrieval.bm25_index import BM25Store

GUIDES = ["nadra", "dgip_passport", "vehicle_traffic", "domicile"]
MAX_WORDS = 350  # the chunker's own limit


def _load(name):
    parsed = parse_frontmatter_markdown((ROOT_DIR / "data" / "verified_guides" / f"{name}.md").read_text(encoding="utf-8"))
    chunks = chunk_document(doc_id=name, department=name, service_type=name, jurisdiction="x",
                            source_title=parsed.title, source_url=parsed.source_url,
                            content_hash="h", text=parsed.text)
    return parsed, chunks


def _table_blocks(body):
    """Groups of consecutive markdown table lines."""
    blocks, current = [], []
    for line in body.splitlines():
        if line.strip().startswith("|"):
            current.append(line.strip())
        elif current:
            blocks.append(current)
            current = []
    if current:
        blocks.append(current)
    return blocks


@pytest.mark.parametrize("name", GUIDES)
def test_no_section_of_a_real_guide_is_cut_into_windows(name):
    parsed, chunks = _load(name)
    for title, body in _split_by_headings(parsed.text):
        words = len(body.split())
        assert words <= MAX_WORDS, f"{name}: section '{title[:50]}' has {words} words, limit {MAX_WORDS}. Split it under two headings."
        assert sum(1 for c in chunks if c.section_title == title) == 1, f"{name}: '{title[:50]}' became several chunks"


@pytest.mark.parametrize("name", GUIDES)
def test_no_chunk_shows_only_part_of_a_table(name):
    """A chunk may hold a whole table or none of it. A half table (header and first rows only) can
    be picked by the search and answered from, even when another chunk holds the whole table."""
    parsed, chunks = _load(name)
    seen = 0
    for title, body in _split_by_headings(parsed.text):
        mine = [c for c in chunks if c.section_title == title]
        for block in _table_blocks(body):
            seen += 1
            counts = [sum(line in c.chunk_text for line in block) for c in mine]
            assert counts == [len(block)], f"{name}: the table in '{title[:50]}' is cut: lines per chunk {counts}, table has {len(block)}"
    if name == "vehicle_traffic":
        assert seen >= 6  # 3.3.1, 3.3A, 3.3B, 3.4, 3.5 and 3.8 have tables; the test must really see them


def test_the_1600_cc_rate_is_in_the_chunk_that_has_the_table_heading():
    _, chunks = _load("vehicle_traffic")
    chunk = next(c for c in chunks if c.section_title.startswith("3.3.1 "))
    assert "Non-Filers" in chunk.section_title and "Section 231B(1)" in chunk.section_title
    assert "| 1301 cc to 1600 cc | 2.00% | 6.00% |" in chunk.chunk_text
    assert chunk.source_url.endswith("WithholdingTaxRatesCard2027.pdf")


def test_keyword_search_puts_the_rate_table_first_for_the_1600_cc_question():
    store = BM25Store()
    store.ensure_loaded()
    for question in ("What is the advance tax for a non-filer registering a 1600 cc car in KP?",
                     "What is the advance tax rate for a non-filer with a 1600 cc car?"):
        top = store.search(question)[0]
        assert top["section_title"].startswith("3.3.1 ") and "6.00%" in top["chunk_text"]


# ---------- the two vehicle taxes must be hard to confuse ----------
def test_registration_tax_and_token_tax_addon_say_they_are_different():
    _, chunks = _load("vehicle_traffic")
    reg = next(c for c in chunks if c.section_title.startswith("3.3.1 "))
    token = next(c for c in chunks if c.section_title.startswith("3.8 "))
    assert "paid when a vehicle is registered" in reg.chunk_text and "not the yearly federal tax" in reg.chunk_text
    assert "NOT the Advance Tax Paid at Registration" in token.section_title
    assert "different tax from the advance tax paid when a vehicle is registered" in token.chunk_text
    assert "section 3.3.1" in token.chunk_text
    # The token-tax amounts are not in the registration chunk and the 6% table is not in the token-tax chunk.
    assert "Rs 120,000" not in reg.chunk_text and "6.00%" not in token.chunk_text


def test_prompt_forbids_documents_that_are_not_in_the_chunks_and_mixing_taxes():
    from app.core.llm_router import SYSTEM_PROMPT
    assert "ONLY if the provided chunks name it" in SYSTEM_PROMPT
    assert "Never add forms, certificates or affidavits from your own knowledge" in SYSTEM_PROMPT
    assert "Do not mix taxes or fees from different sections" in SYSTEM_PROMPT
    assert "Output ONLY valid JSON" in SYSTEM_PROMPT and SYSTEM_PROMPT.count("\n7. Output") == 1


def test_form_c_and_engine_capacity_certificate_are_not_in_any_guide():
    # The live app listed these as required documents. Our guides never mention them.
    for name in GUIDES:
        text = (ROOT_DIR / "data" / "verified_guides" / f"{name}.md").read_text(encoding="utf-8").lower()
        assert "form-c" not in text and "engine capacity certificate" not in text
