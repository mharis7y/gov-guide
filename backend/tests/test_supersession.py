import pytest

from app.ingestion.chunker import chunk_document
from app.retrieval.bm25_index import BM25Store
from app.retrieval.hybrid_retriever import retrieve_active_chunks
from app.retrieval import hybrid_retriever


@pytest.mark.asyncio
async def test_superseded_docs_never_appear_in_retrieval(monkeypatch):
    """Ensures superseded documents are excluded from BM25 and hybrid retrieval."""
    store = BM25Store()
    store.clear()

    old_chunks = chunk_document(
        doc_id="nadra-v1",
        department="nadra",
        service_type="cnic_nicop",
        jurisdiction="Federal (Pakistan)",
        source_title="NADRA Old Guide v1",
        source_url="https://www.nadra.gov.pk/identityDocument/cnic",
        content_hash="oldhash123",
        text="## Old Rule\nOld legacy fee is 99999 PKR and requires obsolete Form Z99.",
        version=1,
        status="active",
    )
    store.add_chunks(old_chunks)

    # Supersede v1 and index v2
    new_chunks = chunk_document(
        doc_id="nadra-v2",
        department="nadra",
        service_type="cnic_nicop",
        jurisdiction="Federal (Pakistan)",
        source_title="NADRA New Guide v2",
        source_url="https://www.nadra.gov.pk/identityDocument/cnic",
        content_hash="newhash456",
        text="## Current Rule\nFresh CNIC requires B-Form (CRC) or Birth Certificate.",
        version=2,
        status="active",
    )
    store.supersede_department("nadra", exclude_doc_id="nadra-v2")
    store.add_chunks(new_chunks)

    async def no_dense(*args, **kwargs):
        return []

    monkeypatch.setattr(hybrid_retriever, "search_pgvector", no_dense)

    # Query specifically for the superseded term "Z99" -> must return 0 results
    old_results = await retrieve_active_chunks("Form Z99 legacy fee", department="nadra", bm25_store=store)
    assert old_results == []

    # Query for active content -> must return only v2
    active_results = await retrieve_active_chunks("B-Form CRC fresh CNIC", department="nadra", bm25_store=store)
    assert len(active_results) >= 1
    assert all(r["doc_id"] == "nadra-v2" for r in active_results)
    assert all(r["status"] == "active" for r in active_results)
