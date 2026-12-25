import pytest

from app.ingestion.cache_hooks import clear_query_cache
from tests.fake_supabase import FakeSupabase


def _db():
    return FakeSupabase(query_cache=[
        {"cache_key": "a", "department_slug": "nadra"},
        {"cache_key": "b", "department_slug": "nadra"},
        {"cache_key": "c", "department_slug": "all"},
        {"cache_key": "d", "department_slug": "domicile"},
    ])


def test_clears_only_that_department_and_cross_department_answers():
    db = _db()
    assert clear_query_cache(db, "nadra") == 3
    assert [r["cache_key"] for r in db.tables["query_cache"]] == ["d"]


def test_zero_rows_is_fine():
    assert clear_query_cache(FakeSupabase(), "dgip_passport") == 0


@pytest.mark.parametrize("bad", ["", None, "NADRA", "cnic", "visa", "nadra or 1=1", "*"])
def test_bad_department_is_refused_and_nothing_is_deleted(bad):
    db = _db()
    with pytest.raises(ValueError):
        clear_query_cache(db, bad)
    assert len(db.tables["query_cache"]) == 4
