"""Tests for the data-track fixes: embeddings, safe update order, and the daily live check."""
import asyncio

import pytest

from app.ingestion import sync_job
from app.ingestion.parser import ParsedDocument
from app.retrieval import pgvector_store
from app.retrieval.bm25_index import BM25Store
from tests.fake_supabase import FakeSupabase


# ---------- embeddings ----------
def test_embedding2_payload_has_prefix_dims_and_no_task_type():
    q = pgvector_store._gemini_payload("gemini-embedding-2", "cnic fee", "RETRIEVAL_QUERY", None)
    assert q["content"]["parts"][0]["text"] == "task: search result | query: cnic fee"
    assert q["outputDimensionality"] == 768 and "taskType" not in q
    d = pgvector_store._gemini_payload("gemini-embedding-2", "Rs 400", "RETRIEVAL_DOCUMENT", "NADRA guide")
    assert d["content"]["parts"][0]["text"] == "title: NADRA guide | text: Rs 400"


def test_older_model_still_uses_task_type():
    b = pgvector_store._gemini_payload("gemini-embedding-001", "x", "RETRIEVAL_DOCUMENT", None)
    assert b["taskType"] == "RETRIEVAL_DOCUMENT" and b["content"]["parts"][0]["text"] == "x"


class _FakeHTTP:
    def __init__(self, values):
        self.values, self.calls = values, []

    def __call__(self, *a, **k):
        return self

    async def __aenter__(self):
        return self

    async def __aexit__(self, *a):
        return False

    async def post(self, url, headers=None, json=None):
        self.calls.append(url)
        outer = self

        class R:
            def raise_for_status(self):
                pass

            def json(self):
                return {"embedding": {"values": outer.values}}
        return R()


def _settings(monkeypatch, **over):
    from types import SimpleNamespace
    base = dict(gemini_api_key="k", gemini_embedding_model="gemini-embedding-2", openrouter_api_key="",
                openrouter_embedding_model="m", openrouter_embedding_fallback=False)
    base.update(over)
    monkeypatch.setattr(pgvector_store, "get_settings", lambda: SimpleNamespace(**base))


def test_embed_text_accepts_768_and_rejects_other_sizes(monkeypatch):
    _settings(monkeypatch)
    monkeypatch.setattr(pgvector_store.httpx, "AsyncClient", _FakeHTTP([0.1] * 768))
    assert len(asyncio.run(pgvector_store.embed_text("hello"))) == 768
    monkeypatch.setattr(pgvector_store.httpx, "AsyncClient", _FakeHTTP([0.1] * 3072))
    assert asyncio.run(pgvector_store.embed_text("hello")) is None


def test_001_payload_uses_task_type_and_768_dims():
    q = pgvector_store._gemini_payload("gemini-embedding-001", "cnic fee", "RETRIEVAL_QUERY", None)
    assert q["taskType"] == "RETRIEVAL_QUERY" and q["outputDimensionality"] == 768
    assert q["content"]["parts"][0]["text"] == "cnic fee"  # no prefix for 001


def test_001_vectors_are_normalised_but_embedding_2_is_left_alone(monkeypatch):
    raw = [3.0] + [0.0] * 767
    _settings(monkeypatch, gemini_embedding_model="gemini-embedding-001")
    monkeypatch.setattr(pgvector_store.httpx, "AsyncClient", _FakeHTTP(raw))
    v = asyncio.run(pgvector_store.embed_text("hello"))
    assert abs(sum(x * x for x in v) - 1.0) < 1e-9
    _settings(monkeypatch, gemini_embedding_model="gemini-embedding-2")
    monkeypatch.setattr(pgvector_store.httpx, "AsyncClient", _FakeHTTP(raw))
    assert asyncio.run(pgvector_store.embed_text("hello"))[0] == 3.0


def test_openrouter_fallback_is_off_by_default(monkeypatch):
    _settings(monkeypatch, gemini_api_key="", openrouter_api_key="or-key")
    http = _FakeHTTP([0.1] * 768)
    monkeypatch.setattr(pgvector_store.httpx, "AsyncClient", http)
    assert asyncio.run(pgvector_store.embed_text("hello")) is None
    assert http.calls == []


# ---------- safe update order ----------
GUIDE = "---\ndepartment: nadra\nservice_type: cnic_nicop\njurisdiction: Federal (Pakistan)\n---\n# Guide\n## Fees\nRenewal Rs 400."


@pytest.fixture
def seeded(tmp_path, monkeypatch):
    (tmp_path / "data" / "verified_guides").mkdir(parents=True)
    (tmp_path / "data" / "verified_guides" / "nadra.md").write_text(GUIDE, encoding="utf-8")
    monkeypatch.setattr(sync_job, "ROOT_DIR", tmp_path)
    sb = FakeSupabase(
        departments=[{"id": "d1", "slug": "nadra"}],
        documents=[{"id": "old", "department_slug": "nadra", "status": "active",
                    "content_hash": "oldhash", "version": 1}],
    )
    monkeypatch.setattr(sync_job, "get_supabase_client", lambda: sb)
    monkeypatch.setattr(sync_job, "get_bm25_store", lambda: BM25Store())
    calls = []
    monkeypatch.setattr(sync_job, "supersede_department_pgvector", lambda d, exclude_doc_id=None: calls.append("supersede"))
    monkeypatch.setattr(sync_job, "clear_query_cache", lambda sb, d: calls.append("invalidate") or 0)
    return sb, calls


def test_failed_save_keeps_old_version_active(seeded, monkeypatch):
    sb, calls = seeded

    async def failing(chunks):
        calls.append("upsert")
        return 0
    monkeypatch.setattr(sync_job, "upsert_chunks_pgvector", failing)
    asyncio.run(sync_job.seed_curated_guides())
    assert calls == ["upsert"]                      # nothing was switched off, cache untouched
    assert [d["status"] for d in sb.tables["documents"]] == ["active"]


def test_successful_save_then_supersede_then_clear_cache(seeded, monkeypatch):
    sb, calls = seeded

    async def ok(chunks):
        calls.append("upsert")
        return len(chunks)
    monkeypatch.setattr(sync_job, "upsert_chunks_pgvector", ok)
    asyncio.run(sync_job.seed_curated_guides())
    assert calls == ["upsert", "supersede", "invalidate"]   # the order is the whole point
    docs = {d["id"]: d for d in sb.tables["documents"]}
    assert docs["old"]["status"] == "superseded"
    new = [d for d in sb.tables["documents"] if d["id"] != "old"]
    assert len(new) == 1 and new[0]["status"] == "active" and new[0]["version"] == 2


# ---------- daily live check ----------
import json  # noqa: E402

FEE = "https://www.nadra.gov.pk/feeStructure"
STEPS = "https://www.nadra.gov.pk/identityDocument/cnic"


@pytest.fixture(autouse=True)
def _no_waiting(monkeypatch):
    monkeypatch.setattr(sync_job, "RECHECK_WAIT_SECONDS", 0)


def _live(monkeypatch, sb, hashes, blocked=()):
    """hashes: {url: hash}, or {url: [first, second, ...]} for a page that answers differently each time
    (the last value repeats). urls in `blocked` fail like a 403. Returns the list of downloaded urls."""
    seen = []

    async def fake_fetch(url):
        seen.append(url)
        if url in blocked:
            return None, "HTTP 403"
        value = hashes[url]
        if isinstance(value, list):
            value = value.pop(0) if len(value) > 1 else value[0]
        return ParsedDocument(title="t", text="x" * 10, content_hash=value, source_url=url, source_mode="live_html"), None
    monkeypatch.setattr(sync_job, "get_supabase_client", lambda: sb)
    monkeypatch.setattr(sync_job, "fetch_and_parse_url", fake_fetch)
    return seen


def _doc_db(live_hash, dept="nadra"):
    return FakeSupabase(documents=[{"id": "doc1", "department_slug": dept, "status": "active", "last_checked_at": "old",
                                    "source_url": "https://x", "content_hash": "curated-hash", "live_hash": live_hash}])


def _saved(sb):
    return json.loads(sb.tables["documents"][0]["live_hash"])


def test_watch_list_puts_the_fee_pages_first():
    assert sync_job.LIVE_WATCH["dgip_passport"][0].endswith("/passport/ordinary-passport.php")
    assert sync_job.LIVE_WATCH["nadra"][0].endswith("/feeStructure")
    assert set(sync_job.LIVE_WATCH) == {"nadra", "dgip_passport", "vehicle_traffic", "domicile"}


def test_first_run_saves_baseline_for_every_page_and_reports_nothing(monkeypatch):
    sb = _doc_db(None)
    _live(monkeypatch, sb, {FEE: "a", STEPS: "b"})
    asyncio.run(sync_job.check_live_sources())
    assert _saved(sb) == {FEE: "a", STEPS: "b"}
    assert sb.tables.get("outdated_reports", []) == []


def test_old_single_hash_baseline_is_replaced_not_reported(monkeypatch):
    sb = _doc_db("0123456789abcdef")
    _live(monkeypatch, sb, {FEE: "a", STEPS: "b"})
    asyncio.run(sync_job.check_live_sources())
    assert _saved(sb) == {FEE: "a", STEPS: "b"}
    assert sb.tables.get("outdated_reports", []) == []


def test_unchanged_pages_are_not_reported_and_last_checked_moves(monkeypatch):
    sb = _doc_db(json.dumps({FEE: "a", STEPS: "b"}))
    _live(monkeypatch, sb, {FEE: "a", STEPS: "b"})
    asyncio.run(sync_job.check_live_sources())
    assert sb.tables.get("outdated_reports", []) == []
    assert sb.tables["documents"][0]["last_checked_at"] != "old"


def test_change_on_the_fee_page_is_reported_once_not_every_day(monkeypatch):
    sb = _doc_db(json.dumps({FEE: "a", STEPS: "b"}))
    _live(monkeypatch, sb, {FEE: "CHANGED", STEPS: "b"})
    asyncio.run(sync_job.check_live_sources())
    asyncio.run(sync_job.check_live_sources())
    reports = sb.tables["outdated_reports"]
    assert len(reports) == 1 and reports[0]["issue_type"] == "drift_detected"
    assert reports[0]["reported_source_url"] == FEE and FEE in reports[0]["user_note"]
    assert _saved(sb) == {FEE: "a", STEPS: "b"}  # baseline stays until the guide is re-checked


def test_blocked_page_is_not_called_verified_and_does_not_block_the_other(monkeypatch):
    sb = _doc_db(json.dumps({FEE: "a", STEPS: "b"}))
    _live(monkeypatch, sb, {FEE: "CHANGED"}, blocked=(STEPS,))
    asyncio.run(sync_job.check_live_sources())
    assert len(sb.tables["outdated_reports"]) == 1          # the readable page is still compared
    sb2 = _doc_db(json.dumps({FEE: "a", STEPS: "b"}))
    _live(monkeypatch, sb2, {FEE: "a"}, blocked=(STEPS,))
    asyncio.run(sync_job.check_live_sources())
    assert sb2.tables.get("outdated_reports", []) == []
    assert sb2.tables["documents"][0]["last_checked_at"] == "old"   # not fully checked, date not moved


def test_all_pages_blocked_changes_nothing(monkeypatch):
    sb = _doc_db(json.dumps({FEE: "a", STEPS: "b"}))
    _live(monkeypatch, sb, {}, blocked=(FEE, STEPS))
    asyncio.run(sync_job.check_live_sources())
    assert _saved(sb) == {FEE: "a", STEPS: "b"}
    assert sb.tables.get("outdated_reports", []) == []
    assert sb.tables["documents"][0]["last_checked_at"] == "old"


def test_javascript_shell_page_does_not_move_last_checked(monkeypatch, caplog):
    url = sync_job.LIVE_WATCH["domicile"][0]
    sb = _doc_db(json.dumps({url: "a"}), dept="domicile")
    _live(monkeypatch, sb, {url: "a"})
    with caplog.at_level("INFO"):
        asyncio.run(sync_job.check_live_sources())
    assert sb.tables["documents"][0]["last_checked_at"] == "old"
    assert "NOT detected" in caplog.text and "Verified unchanged" not in caplog.text


# ---------- a page that answers differently once (seen on the first GitHub Actions run) ----------
def test_unchanged_page_is_downloaded_only_once(monkeypatch):
    sb = _doc_db(json.dumps({FEE: "a", STEPS: "b"}))
    seen = _live(monkeypatch, sb, {FEE: "a", STEPS: "b"})
    asyncio.run(sync_job.check_live_sources())
    assert seen == [FEE, STEPS]


def test_page_that_differs_once_and_then_matches_again_is_not_a_change(monkeypatch, caplog):
    sb = _doc_db(json.dumps({FEE: "a", STEPS: "b"}))
    seen = _live(monkeypatch, sb, {FEE: ["bad", "a"], STEPS: "b"})
    with caplog.at_level("INFO"):
        asyncio.run(sync_job.check_live_sources())
    assert seen.count(FEE) == 2
    assert sb.tables.get("outdated_reports", []) == []
    assert _saved(sb) == {FEE: "a", STEPS: "b"}
    assert "Not a change" in caplog.text and "Verified unchanged" in caplog.text
    assert sb.tables["documents"][0]["last_checked_at"] != "old"


def test_change_is_reported_only_when_the_second_download_agrees(monkeypatch):
    sb = _doc_db(json.dumps({FEE: "a", STEPS: "b"}))
    _live(monkeypatch, sb, {FEE: ["new", "new"], STEPS: "b"})
    asyncio.run(sync_job.check_live_sources())
    reports = sb.tables["outdated_reports"]
    assert len(reports) == 1 and "second download" in reports[0]["user_note"] and FEE in reports[0]["user_note"]


def test_two_different_answers_are_not_reported_and_the_baseline_is_kept(monkeypatch, caplog):
    sb = _doc_db(json.dumps({FEE: "a", STEPS: "b"}))
    _live(monkeypatch, sb, {FEE: ["x1", "x2"], STEPS: "b"})
    with caplog.at_level("INFO"):
        asyncio.run(sync_job.check_live_sources())
    assert sb.tables.get("outdated_reports", []) == []
    assert _saved(sb) == {FEE: "a", STEPS: "b"}
    assert sb.tables["documents"][0]["last_checked_at"] == "old"          # not a complete check
    assert "different text on two downloads" in caplog.text
    assert "characters, hash" in caplog.text                              # lengths and short hashes are logged
    assert "Not fully checked: ['nadra']" in caplog.text


def test_failed_second_download_counts_as_not_checked(monkeypatch):
    sb = _doc_db(json.dumps({FEE: "a", STEPS: "b"}))
    state = {"n": 0}

    async def flaky(url):
        state["n"] += 1
        if url == FEE and state["n"] > 1 and state.get("first_done"):
            return None, "HTTP 503"
        if url == FEE:
            state["first_done"] = True
            return ParsedDocument(title="t", text="x", content_hash="other", source_url=url, source_mode="live_html"), None
        return ParsedDocument(title="t", text="x", content_hash="b", source_url=url, source_mode="live_html"), None
    monkeypatch.setattr(sync_job, "get_supabase_client", lambda: sb)
    monkeypatch.setattr(sync_job, "fetch_and_parse_url", flaky)
    asyncio.run(sync_job.check_live_sources())
    assert sb.tables.get("outdated_reports", []) == []
    assert sb.tables["documents"][0]["last_checked_at"] == "old"


def test_first_baseline_needs_two_matching_downloads(monkeypatch):
    sb = _doc_db(None)
    _live(monkeypatch, sb, {FEE: ["bad", "good"], STEPS: "b"})
    asyncio.run(sync_job.check_live_sources())
    assert _saved(sb) == {STEPS: "b"}                      # the unstable page gets no baseline today
    sb2 = _doc_db(None)
    _live(monkeypatch, sb2, {FEE: ["good", "good"], STEPS: "b"})
    asyncio.run(sync_job.check_live_sources())
    assert _saved(sb2) == {FEE: "good", STEPS: "b"}
