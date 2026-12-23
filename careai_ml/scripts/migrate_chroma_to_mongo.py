"""
One-time migration: copy everything from the old local ChromaDB into MongoDB Atlas Vector Search.

  - Knowledge-base chunks are copied as-is (same text, same embeddings, same ids).
  - Any patient document found in Chroma is re-chunked and stored per user in medical_chunks.

Safe to run more than once (knowledge chunks are upserted by their Chroma id,
patient documents replace their own old chunks).

Run from the careai_ml folder:
    venv\\Scripts\\python.exe scripts\\migrate_chroma_to_mongo.py
Needs: pip install chromadb   (only for this script)
"""
import os
import sys

BASE_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, BASE_DIR)
os.chdir(BASE_DIR)

from dotenv import load_dotenv  # noqa: E402

load_dotenv(os.path.join(BASE_DIR, '.env'))

import chromadb  # noqa: E402
from langchain_core.documents import Document  # noqa: E402

from rag_service import rag_service  # noqa: E402

CHROMA_PATH = os.path.abspath(os.getenv('CHROMA_DB_PATH', './knowledge_base/vector_db'))


def main():
    if not os.path.isdir(CHROMA_PATH):
        print(f"❌ ChromaDB folder not found: {CHROMA_PATH}")
        return 1

    rag_service.initialize(os.getenv('GROQ_API_KEY', ''), auto_index_knowledge=False)

    client = chromadb.PersistentClient(path=CHROMA_PATH)
    total_knowledge = total_user_docs = 0

    for col_info in client.list_collections():
        col = client.get_collection(col_info.name if hasattr(col_info, 'name') else col_info)
        data = col.get(include=['documents', 'metadatas', 'embeddings'])
        ids, docs, metas, vecs = data['ids'], data['documents'], data['metadatas'], data['embeddings']
        print(f"📦 Chroma collection '{col.name}': {len(ids)} records")

        k_chunks, k_ids, k_vecs = [], [], []
        for i, chunk_id in enumerate(ids):
            meta = metas[i] or {}
            text = docs[i] or ''
            user_id = meta.get('user_id')
            if user_id or chunk_id.startswith('user_'):
                # Patient document -> re-chunk and store for that user only
                document_id = meta.get('document_id') or chunk_id
                extra = {k: v for k, v in meta.items()
                         if k not in ('user_id', 'document_id', 'document_type', 'source')}
                n = rag_service.add_user_document(
                    user_id=user_id, document_id=document_id, text=text,
                    document_type=meta.get('document_type', 'medical_document'), metadata=extra)
                total_user_docs += 1
                print(f"   👤 user doc {document_id} -> {n} chunks")
            else:
                k_chunks.append(Document(page_content=text, metadata=meta))
                k_ids.append(f"chroma:{chunk_id}")
                k_vecs.append([float(x) for x in vecs[i]])

        if k_chunks:
            total_knowledge += rag_service._insert_knowledge_chunks(k_chunks, chunk_ids=k_ids, vectors=k_vecs)

    print(f"\n✅ Knowledge chunks copied: {total_knowledge}")
    print(f"✅ Patient documents copied: {total_user_docs}")
    print("⏳ Waiting for Atlas vector indexes to become ready...")
    print("✅ Indexes ready" if rag_service.wait_for_indexes() else
          "⚠️ Indexes not ready yet - check Atlas UI (Atlas Search tab)")
    stats = rag_service.get_stats()
    print(f"📊 MongoDB now has {stats['document_count']} knowledge chunks, "
          f"{stats['user_report_chunks']} patient report chunks")
    return 0


if __name__ == '__main__':
    sys.exit(main())
