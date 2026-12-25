from scripts.search_eval import score_question, summarize, threshold_report

ITEM = {"q": "x", "doc_id": "nadra-cnic-v1", "must_contain": "Rs 400"}


def test_hit_needs_right_department_and_text():
    good = {"department": "nadra", "chunk_text": "Renewal Rs 400"}
    assert score_question(ITEM, [{"department": "dgip_passport", "chunk_text": "Rs 400"}, good]) == (True, 2)
    assert score_question(ITEM, [{"department": "nadra", "chunk_text": "nothing"}])[0] is False


def test_sixth_place_is_a_miss():
    miss = {"department": "nadra", "chunk_text": "no"}
    assert score_question(ITEM, [miss] * 5 + [{"department": "nadra", "chunk_text": "Rs 400"}])[0] is False


def test_summary_and_threshold():
    s = summarize([(ITEM, True, 1), (ITEM, False, None)])
    assert (s["hits"], s["total"]) == (1, 2)
    t = threshold_report([0.7, 0.4], [0.5, 0.3], 0.45)
    assert (t["wrongly_refused"], t["wrongly_answered"], t["gap_exists"]) == (1, 1, False)


def test_every_question_can_be_answered_by_its_guide():
    """Each must_contain text must appear in a chunk of the right guide (so a MISS means search, not a typo)."""
    import json
    from pathlib import Path
    from app.ingestion.chunker import chunk_document
    from app.ingestion.parser import parse_frontmatter_markdown
    from scripts.search_eval import DEPARTMENT, HERE

    root = Path(__file__).resolve().parents[2] / "data" / "verified_guides"
    chunks = {}
    for md in root.glob("*.md"):
        parsed = parse_frontmatter_markdown(md.read_text(encoding="utf-8"))
        dept = parsed.metadata.get("department") or md.stem
        chunks[dept] = [c.chunk_text.lower() for c in chunk_document(
            doc_id=dept, department=dept, service_type="x", jurisdiction="x", source_title="x", source_url="x",
            content_hash="x", text=parsed.text)]
    easy = json.loads((HERE / "questions_easy.json").read_text(encoding="utf-8"))["questions"]
    hard = json.loads((HERE / "questions_hard.json").read_text(encoding="utf-8"))["in_scope"]
    for q in easy + hard:
        dept = DEPARTMENT[q["doc_id"]]
        assert any(q["must_contain"].lower() in c for c in chunks[dept]), (q["q"], q["must_contain"])


def test_kp_is_in_scope_and_punjab_is_off_topic():
    import json
    from scripts.search_eval import HERE
    hard = json.loads((HERE / "questions_hard.json").read_text(encoding="utf-8"))
    assert not any("Khyber Pakhtunkhwa" in q for q in hard["off_topic"])
    assert any("Punjab" in q for q in hard["off_topic"])


def test_local_index_ranks_by_cosine_and_respects_department():
    from scripts.search_eval import LocalIndex
    idx = LocalIndex([
        {"department": "nadra", "chunk_text": "a", "vec": [1.0, 0.0]},
        {"department": "nadra", "chunk_text": "b", "vec": [0.0, 1.0]},
        {"department": "domicile", "chunk_text": "c", "vec": [0.9, 0.1]},
    ])
    hits = idx.search([1.0, 0.0], None, 5)
    assert [h["chunk_text"] for h in hits] == ["a", "c", "b"]
    assert [h["chunk_text"] for h in idx.search([1.0, 0.0], "domicile", 5)] == ["c"]


def test_check_setup_reports_names_never_values():
    from types import SimpleNamespace
    from scripts.check_setup import check_database, check_env
    s = SimpleNamespace(supabase_url="https://x.supabase.co", supabase_service_role_key=" ", gemini_api_key="secret-value")
    res = check_env(s)
    assert [(n, ok) for n, ok, _ in res] == [("SUPABASE_URL", True), ("SUPABASE_SERVICE_ROLE_KEY", False), ("GEMINI_API_KEY", True)]
    assert all("secret-value" not in msg for _, _, msg in res)

    from tests.fake_supabase import FakeSupabase
    slugs = ["nadra", "dgip_passport", "vehicle_traffic", "domicile"]
    ok, _ = check_database(FakeSupabase(departments=[{"id": str(i), "slug": x} for i, x in enumerate(slugs)], documents=[]))
    assert ok
    bad, msg = check_database(FakeSupabase(departments=[], documents=[]))
    assert not bad and "expected" in msg
