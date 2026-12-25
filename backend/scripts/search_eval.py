"""Search quality check against the REAL Supabase table (document_chunks) and the real embedding model.

Run from the backend folder, with SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY and GEMINI_API_KEY in backend/.env:
    python -m scripts.search_eval                      # easy set
    python -m scripts.search_eval --set hard           # Roman Urdu / short / misspelled + off-topic scores
    python -m scripts.search_eval --set all --threshold 0.35

A question is a HIT when one of the top 5 chunks comes from the expected department and contains the
`must_contain` text. For off-topic questions we only print the top cosine score, to see whether a
cutoff (the SQL function default is 0.35) separates real questions from off-topic ones.
Questions were written by us from the guides: this is a small home-made test, not a benchmark.
Vehicle and Domicile questions are for the Khyber Pakhtunkhwa (KP) guides (province chosen 25 Dec 2026).

--local needs ONLY GEMINI_API_KEY: it chunks data/verified_guides/*.md with the backend chunker, embeds the chunks
with the backend embed_text(), and searches them in memory. Use it to test the real guides before Supabase is ready.
"""
from __future__ import annotations

import argparse
import asyncio
import json
from collections import defaultdict
from pathlib import Path

TOP_K = 5
HERE = Path(__file__).resolve().parent.parent / "tests" / "eval"
DEPARTMENT = {
    "nadra-cnic-v1": "nadra", "dgip-passport-v1": "dgip_passport",
    "kp-excise-vehicle-v1": "vehicle_traffic", "kp-domicile-v1": "domicile",
}


def score_question(item: dict, hits: list[dict]) -> tuple[bool, int | None]:
    """hits: chunk dicts, best first. Returns (is_hit, rank or None)."""
    dept, needle = DEPARTMENT[item["doc_id"]], item["must_contain"].lower()
    for rank, h in enumerate(hits[:TOP_K], start=1):
        if h.get("department") == dept and needle in h.get("chunk_text", "").lower():
            return True, rank
    return False, None


def summarize(results: list[tuple[dict, bool, int | None]]) -> dict:
    per: dict[str, list[int]] = defaultdict(lambda: [0, 0])
    for item, ok, _ in results:
        per[item["doc_id"]][1] += 1
        per[item["doc_id"]][0] += int(ok)
    hits = sum(v[0] for v in per.values())
    total = sum(v[1] for v in per.values())
    return {"hits": hits, "total": total, "rate": hits / total if total else 0.0,
            "per_doc": {k: tuple(v) for k, v in per.items()}}


def threshold_report(in_scope: list[float], off_topic: list[float], threshold: float) -> dict:
    return {
        "threshold": threshold,
        "wrongly_refused": sum(1 for s in in_scope if s < threshold), "in_scope_total": len(in_scope),
        "wrongly_answered": sum(1 for s in off_topic if s >= threshold), "off_topic_total": len(off_topic),
        "in_scope_min": min(in_scope) if in_scope else None,
        "off_topic_max": max(off_topic) if off_topic else None,
        "gap_exists": bool(in_scope and off_topic and min(in_scope) > max(off_topic)),
    }


async def top_hits(sb, question: str, department: str | None, threshold: float = 0.0) -> list[dict]:
    """Same embedding call and same SQL function as the live backend (threshold 0 shows every score)."""
    from app.retrieval.pgvector_store import embed_text
    vec = await embed_text(question, task_type="RETRIEVAL_QUERY")
    if vec is None:
        raise RuntimeError("embedding failed: check GEMINI_API_KEY and GEMINI_EMBEDDING_MODEL")
    if isinstance(sb, LocalIndex):
        return sb.search(vec, department, TOP_K)
    res = sb.rpc("match_active_chunks", {"query_embedding": vec, "filter_department": department,
                                          "match_count": TOP_K, "match_threshold": threshold}).execute()
    return list(res.data or [])


class LocalIndex:
    """The guide files, chunked and embedded in memory. Same chunker and embed_text() as the backend."""

    def __init__(self, rows: list[dict]):
        self.rows = rows

    @classmethod
    async def build(cls, guides_dir: Path) -> "LocalIndex":
        from app.ingestion.chunker import chunk_document
        from app.ingestion.parser import parse_frontmatter_markdown
        from app.retrieval.pgvector_store import embed_text
        rows = []
        for md in sorted(guides_dir.glob("*.md")):
            parsed = parse_frontmatter_markdown(md.read_text(encoding="utf-8"))
            dept = parsed.metadata.get("department") or md.stem
            chunks = chunk_document(
                doc_id=f"local-{dept}", department=dept, service_type=parsed.metadata.get("service_type", dept),
                jurisdiction=parsed.metadata.get("jurisdiction", ""), source_title=parsed.title,
                source_url=parsed.source_url or "", content_hash=parsed.content_hash, text=parsed.text)
            for c in chunks:
                vec = await embed_text(c.chunk_text, task_type="RETRIEVAL_DOCUMENT", title=c.source_title)
                if vec is None:
                    raise RuntimeError("embedding failed: check GEMINI_API_KEY and GEMINI_EMBEDDING_MODEL")
                rows.append({"department": dept, "chunk_text": c.chunk_text, "vec": vec})
            print(f"  {dept}: {len(chunks)} chunks")
        return cls(rows)

    def search(self, vec: list[float], department: str | None, top_k: int) -> list[dict]:
        def cos(a, b):
            na = sum(x * x for x in a) ** 0.5
            nb = sum(x * x for x in b) ** 0.5
            return sum(x * y for x, y in zip(a, b)) / (na * nb) if na and nb else 0.0
        rows = [r for r in self.rows if department in (None, r["department"])]
        hits = sorted(({"department": r["department"], "chunk_text": r["chunk_text"], "score": cos(vec, r["vec"])}
                       for r in rows), key=lambda h: h["score"], reverse=True)
        return hits[:top_k]


async def run(args, sb=None) -> None:
    from app.core.config import get_settings
    print(f"Embedding model: {get_settings().gemini_embedding_model}")
    if args.local:
        sb = await LocalIndex.build(Path(__file__).resolve().parents[2] / "data" / "verified_guides")
    else:
        from app.db.supabase_client import get_supabase_client
        sb = sb or get_supabase_client()
    if sb is None:
        raise SystemExit("Supabase is not configured (see backend/.env.example). Use --local to test without it.")
    wanted = set(args.departments.split(","))
    keep = lambda it: DEPARTMENT[it["doc_id"]] in wanted  # noqa: E731

    async def scored(items, label):
        results, tops = [], []
        for it in items:
            hits = await top_hits(sb, it["q"], DEPARTMENT[it["doc_id"]] if args.filter else None)
            ok, rank = score_question(it, hits)
            top = hits[0]["score"] if hits else 0.0
            results.append((it, ok, rank)); tops.append(top)
            print(("HIT  " if ok else "MISS ") + f"rank={rank}  top_score={top:.3f}  {it['q']}")
        s = summarize(results)
        print(f"\n[{label}] top-{TOP_K} hit rate: {s['hits']}/{s['total']} = {s['rate']:.0%}  (target 90%)")
        return tops

    if args.set in ("easy", "all"):
        easy = [q for q in json.loads((HERE / "questions_easy.json").read_text(encoding="utf-8"))["questions"] if keep(q)]
        print("=== EASY SET ===")
        await scored(easy, "easy")
    if args.set in ("hard", "all"):
        hard = json.loads((HERE / "questions_hard.json").read_text(encoding="utf-8"))
        print("\n=== HARD SET: in scope ===")
        in_scores = await scored([q for q in hard["in_scope"] if keep(q)], "hard in-scope")
        print("\n=== HARD SET: off topic ===")
        off_scores = []
        for q in hard["off_topic"]:
            hits = await top_hits(sb, q, None)
            top = hits[0]["score"] if hits else 0.0
            off_scores.append(top); print(f"top_score={top:.3f}  {q}")
        t = threshold_report(in_scores, off_scores, args.threshold)
        print(f"\nCutoff {t['threshold']}: real questions refused {t['wrongly_refused']}/{t['in_scope_total']}, "
              f"off-topic answered {t['wrongly_answered']}/{t['off_topic_total']}")
        print("Clean gap between the groups." if t["gap_exists"] else "No clean gap: the groups overlap.")


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--set", choices=["easy", "hard", "all"], default="easy")
    ap.add_argument("--filter", action="store_true", help="filter by department like the backend")
    ap.add_argument("--threshold", type=float, default=0.35)
    ap.add_argument("--departments", default="nadra,dgip_passport,vehicle_traffic,domicile",
                    help="comma list: nadra,dgip_passport,vehicle_traffic,domicile")
    ap.add_argument("--local", action="store_true",
                    help="no Supabase: embed the guide files in memory (needs only GEMINI_API_KEY)")
    asyncio.run(run(ap.parse_args()))


if __name__ == "__main__":
    main()
