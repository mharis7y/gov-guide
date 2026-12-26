import json

from scripts import export_snapshot
from tests.fake_supabase import FakeSupabase


def _db():
    return FakeSupabase(
        documents=[
            {"id": "d1", "department_slug": "nadra", "status": "active", "version": 2, "title": "N", "source_url": "https://n",
             "live_hash": '{"a": "b"}', "secret_note": "x"},
            {"id": "d0", "department_slug": "nadra", "status": "superseded", "version": 1, "title": "old"},
        ],
        document_chunks=[
            {"chunk_id": "c1", "department": "nadra", "status": "active", "version": 2, "section_title": "1.6 Fees",
             "chunk_text": "Rs 400", "embedding": [0.1] * 768, "source_url": "https://n/fee"},
            {"chunk_id": "c0", "department": "nadra", "status": "superseded", "version": 1, "section_title": "old", "chunk_text": "old"},
        ],
    )


def test_snapshot_has_only_active_rows_and_no_vectors_or_extra_columns():
    snap = export_snapshot.build_snapshot(_db())
    assert [d["id"] for d in snap["documents"]] == ["d1"]
    assert [c["chunk_id"] for c in snap["chunks"]] == ["c1"]
    assert "embedding" not in snap["chunks"][0] and "embedding" not in export_snapshot.CHUNK_COLUMNS
    assert "secret_note" not in snap["documents"][0]
    assert snap["counts"] == {"documents": 1, "chunks": 1, "chunks_by_department": {"nadra": 1}}


def test_snapshot_only_reads_the_database():
    sb = _db()
    export_snapshot.build_snapshot(sb)
    assert {mode for mode, _t, _p in sb.log} == {"select"}


def test_file_is_written_as_readable_json(tmp_path):
    path = export_snapshot.write_snapshot(export_snapshot.build_snapshot(_db()), tmp_path / "backups")
    data = json.loads(path.read_text(encoding="utf-8"))
    assert path.name.startswith("snapshot-") and data["chunks"][0]["chunk_text"] == "Rs 400"


def test_main_fails_politely_without_a_database(monkeypatch, capsys):
    monkeypatch.setattr(export_snapshot, "get_supabase_client", lambda: None)
    monkeypatch.setattr("sys.argv", ["export_snapshot"])
    assert export_snapshot.main() == 1
    assert "FAIL" in capsys.readouterr().out


def _table_columns(table):
    import re
    from app.core.config import ROOT_DIR
    sql = (ROOT_DIR / "backend" / "app" / "db" / "schema.sql").read_text(encoding="utf-8")
    body = re.search(rf"CREATE TABLE IF NOT EXISTS {table} \((.*?)\n\);", sql, re.S).group(1)
    return {m.group(1) for m in re.finditer(r"^\s{4}([a-z_]+) ", body, re.M)}


def test_every_exported_column_exists_in_the_real_tables():
    # A wrong column name would make Supabase refuse the request, which a fake database cannot show.
    assert set(export_snapshot.DOCUMENT_COLUMNS) <= _table_columns("documents")
    assert set(export_snapshot.CHUNK_COLUMNS) <= _table_columns("document_chunks")
