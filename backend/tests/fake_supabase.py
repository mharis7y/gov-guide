"""A tiny in-memory stand-in for the Supabase client, just enough for ingestion tests."""
from __future__ import annotations

import itertools
from types import SimpleNamespace


class FakeQuery:
    def __init__(self, db, table):
        self.db, self.table_name = db, table
        self.mode, self.payload, self.filters = "select", None, []

    def select(self, *_a, **_k):
        self.mode = "select"
        return self

    def insert(self, row):
        self.mode, self.payload = "insert", row
        return self

    def update(self, row):
        self.mode, self.payload = "update", row
        return self

    def delete(self):
        self.mode = "delete"
        return self

    def in_(self, col, vals):
        self.filters.append(lambda r, c=col, v=tuple(vals): r.get(c) in v)
        return self

    def eq(self, col, val):
        self.filters.append(lambda r, c=col, v=val: r.get(c) == v)
        return self

    def limit(self, *_a):
        return self

    def execute(self):
        rows = self.db.tables.setdefault(self.table_name, [])
        match = [r for r in rows if all(f(r) for f in self.filters)]
        self.db.log.append((self.mode, self.table_name, self.payload))
        if self.mode == "insert":
            row = dict(self.payload)
            row.setdefault("id", f"id-{next(self.db.ids)}")
            rows.append(row)
            return SimpleNamespace(data=[row])
        if self.mode == "delete":
            rows[:] = [r for r in rows if r not in match]
            return SimpleNamespace(data=match)
        if self.mode == "update":
            for r in match:
                r.update(self.payload)
            return SimpleNamespace(data=match)
        return SimpleNamespace(data=[dict(r) for r in match])


class FakeSupabase:
    def __init__(self, **tables):
        self.tables = {k: [dict(r) for r in v] for k, v in tables.items()}
        self.log, self.ids = [], itertools.count(1)

    def table(self, name):
        return FakeQuery(self, name)
