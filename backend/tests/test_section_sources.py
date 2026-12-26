"""Each section carries its own official source link into its chunks (and the 3.3 wording)."""
import asyncio

import pytest

from app.core.config import ROOT_DIR
from app.core.guardrails import verify_citations
from app.core.schemas import Citation
from app.ingestion import sync_job
from app.ingestion.chunker import _section_source_url, chunk_document
from app.ingestion.parser import parse_frontmatter_markdown
from app.retrieval.bm25_index import BM25Store
from tests.fake_supabase import FakeSupabase

GUIDE_URL = "https://guide.example.gov.pk/main"
FBR = "https://download1.fbr.gov.pk/Docs/202681113864992WithholdingTaxRatesCard2027.pdf"


# ---------- the helper ----------
@pytest.mark.parametrize("text,expected", [
    ("Rates.\nSource: https://a.gov.pk/fees (read 25 Dec 2026)", "https://a.gov.pk/fees"),
    ("Sources: https://a.gov.pk/one and https://b.gov.pk/two", "https://a.gov.pk/one"),
    ("Source: FBR card (https://a.gov.pk/card.pdf), section 234.", "https://a.gov.pk/card.pdf"),
    ("Source: https://a.gov.pk/page.", "https://a.gov.pk/page"),
    ("**Source:** https://a.gov.pk/bold", "https://a.gov.pk/bold"),
    ("source: https://a.gov.pk/lower", "https://a.gov.pk/lower"),
])
def test_first_https_link_on_the_source_line_is_used(text, expected):
    assert _section_source_url(text, GUIDE_URL) == expected


@pytest.mark.parametrize("text", [
    "No source line at all.",
    "Source: the FBR card (above)",                               # a Source line without a link
    "See https://a.gov.pk/x for more.",                           # a link, but not on a Source line
    "The Source: https://a.gov.pk/x is mentioned mid-sentence",   # not at the start of a line
    "Source: http://a.gov.pk/not-secure",                         # only https links are accepted
    "Source: https://a.gov.pk/" + "x" * 600,                      # longer than the 500-character limit
])
def test_falls_back_to_the_guide_url(text):
    assert _section_source_url(text, GUIDE_URL) == GUIDE_URL


def _chunks(text, **kw):
    return chunk_document(doc_id="d", department="nadra", service_type="x", jurisdiction="Federal",
                          source_title="Guide", source_url=GUIDE_URL, content_hash="h", text=text, **kw)


def test_each_section_gets_its_own_url_and_others_keep_the_guide_url():
    text = ("## One\nSteps.\n\n## Two\nFees.\nSource: https://a.gov.pk/fees\n\n"
            "## Three\nMore steps.\n")
    urls = {c.section_title: c.source_url for c in _chunks(text)}
    assert urls == {"One": GUIDE_URL, "Two": "https://a.gov.pk/fees", "Three": GUIDE_URL}


def test_every_window_of_a_long_section_has_the_section_url():
    body = " ".join(["word"] * 900)
    chunks = _chunks(f"## Long\n{body}\nSource: https://a.gov.pk/long\n", max_words=200, overlap_words=20)
    assert len(chunks) > 2
    assert {c.source_url for c in chunks} == {"https://a.gov.pk/long"}


def test_text_without_source_lines_behaves_as_before():
    # This is the admin-upload case: the admin's chosen URL stays on every chunk.
    assert {c.source_url for c in _chunks("## A\nx\n\n## B\ny\n")} == {GUIDE_URL}


# ---------- the real guides ----------
def _guide_urls(name):
    parsed = parse_frontmatter_markdown((ROOT_DIR / "data" / "verified_guides" / f"{name}.md").read_text(encoding="utf-8"))
    chunks = chunk_document(doc_id=name, department=name, service_type=name, jurisdiction="x",
                            source_title=parsed.title, source_url=parsed.source_url,
                            content_hash="h", text=parsed.text)
    out = {}
    for c in chunks:
        out.setdefault(c.section_title.split(" ")[0], set()).add(c.source_url)
    return parsed.source_url, out, chunks


def test_vehicle_advance_tax_sections_cite_the_fbr_card_not_kp_excise():
    guide_url, urls, _ = _guide_urls("vehicle_traffic")
    for section in ("3.3", "3.3.1", "3.3A", "3.3B", "3.8"):
        assert urls[section] == {FBR}, section
    for section in ("3.2", "3.4", "3.5"):
        assert urls[section] == {"https://www.kpexcise.gov.pk/new/mvtax/"}, section
    assert urls["3.6"] == {guide_url}                       # no Source line: the guide's URL


def test_cnic_fee_sections_cite_the_fee_page():
    guide_url, urls, _ = _guide_urls("nadra")
    assert urls["1.6"] == {"https://www.nadra.gov.pk/feeStructure"}
    assert urls["1.7"] == {"https://www.nadra.gov.pk/identityDocument/cnic"}
    assert urls["1.1"] == {guide_url}


def test_passport_and_domicile_sections_keep_valid_https_urls():
    _, p, _ = _guide_urls("dgip_passport")
    assert p["2.6"] == {"https://dgip.gov.pk/passport/ordinary-passport.php"}
    _, d, _ = _guide_urls("domicile")
    assert d["4.3"] == {"https://cfc.kp.gov.pk/Home/FAQs"}


@pytest.mark.parametrize("name", ["nadra", "dgip_passport", "vehicle_traffic", "domicile"])
def test_every_chunk_url_is_a_short_https_link(name):
    _, _, chunks = _guide_urls(name)
    assert chunks and all(c.source_url.startswith("https://") and len(c.source_url) <= 500 for c in chunks)


# ---------- the 3.3 wording ----------
def test_advance_tax_text_says_fbr_rates_are_not_confirmed_by_kp_excise():
    _, _, chunks = _guide_urls("vehicle_traffic")
    tax = next(c for c in chunks if c.section_title.startswith("3.3 "))
    text = " ".join(tax.chunk_text.split())
    assert "set by the Federal Board of Revenue" in text
    assert "does not publish or confirm these rates" in text
    assert "confirmed by KP Excise" not in text and "KP Excise confirmed" not in text
    assert "ask the Excise office which rate applies to your vehicle" not in text  # old wording


# ---------- citation check still works with per-section URLs ----------
def test_citation_check_keeps_the_fbr_link_and_drops_a_link_that_was_not_retrieved():
    _, _, chunks = _guide_urls("vehicle_traffic")
    fbr_chunk = next(c for c in chunks if c.section_title.startswith("3.3 ")).to_payload()
    retrieved = [fbr_chunk]
    kept = verify_citations([Citation(title="FBR", url=FBR)], retrieved)
    assert [c.url for c in kept] == [FBR]
    # A model that cites the KP page when only the FBR chunk was retrieved is corrected to the FBR link.
    fixed = verify_citations([Citation(title="KP", url="https://www.kpexcise.gov.pk/new/mvtax/")], retrieved)
    assert [c.url for c in fixed] == [FBR]


# ---------- loading again after a chunker change ----------
GUIDE = """---
department: nadra
source_url: https://www.nadra.gov.pk/identityDocument/cnic
---
# Guide
## 1.1 Steps
Steps.
## 1.2 Fees
Fees.
Source: https://www.nadra.gov.pk/feeStructure
"""


@pytest.fixture
def same_text_seeded(tmp_path, monkeypatch):
    (tmp_path / "data" / "verified_guides").mkdir(parents=True)
    path = tmp_path / "data" / "verified_guides" / "nadra.md"
    path.write_text(GUIDE, encoding="utf-8")
    parsed = parse_frontmatter_markdown(GUIDE)
    monkeypatch.setattr(sync_job, "ROOT_DIR", tmp_path)
    sb = FakeSupabase(
        departments=[{"id": "d1", "slug": "nadra"}],
        documents=[{"id": "old", "department_slug": "nadra", "status": "active",
                    "content_hash": parsed.content_hash, "version": 1}],
    )
    monkeypatch.setattr(sync_job, "get_supabase_client", lambda: sb)
    monkeypatch.setattr(sync_job, "get_bm25_store", lambda: BM25Store())
    saved = []

    async def ok(chunks):
        saved.append([c.source_url for c in chunks])
        return len(chunks)
    monkeypatch.setattr(sync_job, "upsert_chunks_pgvector", ok)
    monkeypatch.setattr(sync_job, "supersede_department_pgvector", lambda d, exclude_doc_id=None: None)
    monkeypatch.setattr(sync_job, "clear_query_cache", lambda sb, d: 0)
    return sb, saved


def test_unchanged_text_is_skipped_unless_forced(same_text_seeded):
    sb, saved = same_text_seeded
    asyncio.run(sync_job.seed_curated_guides())
    assert saved == [] and len(sb.tables["documents"]) == 1
    asyncio.run(sync_job.seed_curated_guides(force=True))
    assert len(saved) == 1 and "https://www.nadra.gov.pk/feeStructure" in saved[0]
    assert saved[0][0] == "https://www.nadra.gov.pk/identityDocument/cnic"   # sections without a Source line
    docs = {d["id"]: d for d in sb.tables["documents"]}
    assert docs["old"]["status"] == "superseded"
    assert [d["version"] for d in sb.tables["documents"] if d["id"] != "old"] == [2]


def test_daily_check_still_reads_the_guide_level_watch_list():
    assert sync_job.LIVE_WATCH["vehicle_traffic"] == ["https://www.kpexcise.gov.pk/new/mvtax/"]
