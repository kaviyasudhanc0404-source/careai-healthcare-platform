"""
Search for Nalan, the Nalvia assistant. The answers themselves are written by the Node backend.
Uses MongoDB Atlas Vector Search for vector storage and fastembed (ONNX) for embeddings

Two collections live in the vector cluster:
  - knowledge_chunks : shared medical knowledge (knowledge_base/medical_docs)
  - medical_chunks   : each patient's own uploaded reports, ALWAYS searched with a userId filter
"""

import os
import threading
import time
from datetime import datetime, timezone
from typing import List, Dict, Any, Optional

from bson.binary import Binary, BinaryVectorDtype
from fastembed import TextEmbedding
from langchain_core.documents import Document
from langchain_text_splitters import RecursiveCharacterTextSplitter
from pymongo import ASCENDING, MongoClient, ReplaceOne
from pymongo.errors import OperationFailure
from pymongo.operations import SearchIndexModel
from pypdf import PdfReader

# Configuration
BASE_DIR = os.path.dirname(os.path.abspath(__file__))
KNOWLEDGE_BASE_PATH = os.path.join(BASE_DIR, 'knowledge_base', 'medical_docs')
# Same model and vectors as the sentence-transformers version, so stored embeddings stay valid.
# Changing it means re-embedding every stored chunk.
EMBEDDING_MODEL = os.getenv('EMBEDDING_MODEL', 'sentence-transformers/all-MiniLM-L6-v2')
EMBEDDING_DIMENSIONS = 384  # all-MiniLM-L6-v2
# Model files ship with the app (models/embeddings), so cold starts need no download
EMBEDDING_CACHE_DIR = os.path.join(BASE_DIR, 'models', 'embeddings')
CHUNK_SIZE = 500
CHUNK_OVERLAP = 50
TOP_K_RESULTS = 5
TOP_K_USER_RESULTS = 4

# Minimum cosine similarity to use a chunk as context
KNOWLEDGE_MIN_SIMILARITY = 0.3
USER_DOC_MIN_SIMILARITY = 0.15  # the patient's own reports are always worth showing when loosely related

# After a failed start the database is tried again, at most this often
RETRY_SECONDS = 30

MONGODB_VECTOR_URI = os.getenv('MONGODB_VECTOR_URI', '')
MONGODB_VECTOR_DB = os.getenv('MONGODB_VECTOR_DB', 'careai_rag')
KNOWLEDGE_COLLECTION = os.getenv('MONGODB_KNOWLEDGE_COLLECTION', 'knowledge_chunks')
USER_DOCS_COLLECTION = os.getenv('MONGODB_USER_DOCS_COLLECTION', 'medical_chunks')
VECTOR_INDEX_NAME = os.getenv('MONGODB_VECTOR_INDEX', 'vector_index')


class Embeddings:
    """Text embeddings with fastembed (normalized vectors -> cosine similarity)"""
    def __init__(self, model_name: str = EMBEDDING_MODEL):
        self.model = TextEmbedding(model_name, cache_dir=EMBEDDING_CACHE_DIR, threads=1)

    def embed_documents(self, texts: List[str]) -> List[List[float]]:
        return [vector.tolist() for vector in self.model.embed(texts)]

    def embed_query(self, text: str) -> List[float]:
        return self.embed_documents([text])[0]


def to_bson_vector(vector: List[float]) -> Binary:
    """Store vectors as BSON float32 binary: about 3x smaller than a normal array."""
    return Binary.from_vector(vector, BinaryVectorDtype.FLOAT32)


class RAGService:
    def __init__(self):
        self.embeddings = None
        self.mongo_client = None
        self.knowledge_col = None
        self.user_docs_col = None
        self.is_initialized = False
        self._starting = threading.Lock()
        self._next_try = 0.0
        self.splitter = RecursiveCharacterTextSplitter(
            chunk_size=CHUNK_SIZE,
            chunk_overlap=CHUNK_OVERLAP,
            length_function=len,
            separators=["\n\n", "\n", " ", ""]
        )

    def ensure_ready(self) -> bool:
        """Starts the service when it is not running yet, so one failed connection does not switch it off for good"""
        if self.is_initialized:
            return True
        # While one request is trying, the others are answered at once
        if not self._starting.acquire(blocking=False):
            return False
        try:
            if not self.is_initialized and time.monotonic() >= self._next_try:
                self.initialize()
        except Exception:
            self._next_try = time.monotonic() + RETRY_SECONDS  # initialize() has printed the reason
        finally:
            self._starting.release()
        return self.is_initialized

    def initialize(self, auto_index_knowledge: bool = True):
        """Initialize the RAG service with embeddings and the MongoDB vector store"""
        try:
            print("🔄 Initializing RAG Service...")

            print(f"🔄 Loading embedding model: {EMBEDDING_MODEL}")
            self.embeddings = self.embeddings or Embeddings(model_name=EMBEDDING_MODEL)
            print("✅ Embeddings model loaded")

            # Connect to MongoDB Atlas (vector cluster)
            if not MONGODB_VECTOR_URI:
                raise Exception("MONGODB_VECTOR_URI is not set")
            print("🔄 Connecting to MongoDB Atlas vector cluster...")
            self.mongo_client = MongoClient(MONGODB_VECTOR_URI, serverSelectionTimeoutMS=20000)
            self.mongo_client.admin.command('ping')
            db = self.mongo_client[MONGODB_VECTOR_DB]
            self.knowledge_col = db[KNOWLEDGE_COLLECTION]
            self.user_docs_col = db[USER_DOCS_COLLECTION]
            print(f"✅ Connected to MongoDB vector DB '{MONGODB_VECTOR_DB}'")

            self._ensure_indexes()

            # Index the shared knowledge base the first time
            knowledge_count = self.knowledge_col.estimated_document_count()
            if knowledge_count == 0 and auto_index_knowledge:
                print("🔄 Knowledge collection is empty - indexing knowledge base files...")
                self._index_documents()
            else:
                print(f"✅ Knowledge base loaded with {knowledge_count} chunks")

            self.is_initialized = True
            print("✅ RAG Service initialized successfully")
            return True

        except Exception as e:
            print(f"❌ Failed to initialize RAG Service: {str(e)}")
            raise e

    # ---------- Index setup ----------

    def _ensure_indexes(self):
        """Create normal + Atlas Vector Search indexes if they don't exist yet"""
        db = self.mongo_client[MONGODB_VECTOR_DB]
        existing = set(db.list_collection_names())
        for name in (KNOWLEDGE_COLLECTION, USER_DOCS_COLLECTION):
            if name not in existing:
                db.create_collection(name)

        # Normal index for fast delete / list of one document's chunks
        self.user_docs_col.create_index([("userId", ASCENDING), ("documentId", ASCENDING)])
        self.knowledge_col.create_index([("chunkId", ASCENDING)], unique=True, sparse=True)

        vector_field = {"type": "vector", "path": "embedding",
                        "numDimensions": EMBEDDING_DIMENSIONS, "similarity": "cosine"}
        definitions = {
            self.knowledge_col: {"fields": [vector_field]},
            self.user_docs_col: {"fields": [vector_field,
                                            {"type": "filter", "path": "userId"},
                                            {"type": "filter", "path": "documentId"}]},
        }
        for col, definition in definitions.items():
            try:
                names = {ix['name'] for ix in col.list_search_indexes()}
                if VECTOR_INDEX_NAME in names:
                    continue
                col.create_search_index(SearchIndexModel(
                    definition=definition, name=VECTOR_INDEX_NAME, type="vectorSearch"))
                print(f"🆕 Created vector index '{VECTOR_INDEX_NAME}' on {col.name} (ready in ~1 minute)")
            except OperationFailure as e:
                print(f"⚠️ Could not create vector index on {col.name}: {e}. "
                      f"Create it in Atlas UI: Atlas Search -> Create Search Index -> Vector Search.")

    def wait_for_indexes(self, timeout_s: int = 180) -> bool:
        """Block until both vector indexes are queryable (used by scripts)"""
        deadline = time.time() + timeout_s
        while time.time() < deadline:
            ready = []
            for col in (self.knowledge_col, self.user_docs_col):
                ix = [i for i in col.list_search_indexes() if i['name'] == VECTOR_INDEX_NAME]
                ready.append(bool(ix) and ix[0].get('queryable', False))
            if all(ready):
                return True
            time.sleep(5)
        return False

    # ---------- Shared knowledge base ----------

    def _index_documents(self):
        """Index documents from the knowledge base directory"""
        if not os.path.exists(KNOWLEDGE_BASE_PATH):
            os.makedirs(KNOWLEDGE_BASE_PATH, exist_ok=True)
            print(f"📁 Created knowledge base directory: {KNOWLEDGE_BASE_PATH}")
            return

        documents = []
        for name in sorted(os.listdir(KNOWLEDGE_BASE_PATH)):
            path = os.path.join(KNOWLEDGE_BASE_PATH, name)
            try:
                if name.endswith('.txt'):
                    with open(path, encoding='utf-8') as f:
                        documents.append(Document(page_content=f.read(), metadata={'source': path}))
                elif name.endswith('.pdf'):
                    documents.extend(
                        Document(page_content=page.extract_text() or '', metadata={'source': path, 'page': i})
                        for i, page in enumerate(PdfReader(path).pages)
                    )
                else:
                    continue
                print(f"✅ Loaded: {name}")
            except Exception as e:
                print(f"⚠️ Failed to load {name}: {e}")

        if not documents:
            print("⚠️ No documents found to index")
            return

        chunks = self.splitter.split_documents(documents)
        print(f"📄 Split into {len(chunks)} chunks")
        self._insert_knowledge_chunks(chunks)
        print(f"✅ Indexed {len(chunks)} document chunks")

    def _insert_knowledge_chunks(self, chunks: List[Document], chunk_ids: Optional[List[str]] = None,
                                 vectors: Optional[List[List[float]]] = None) -> int:
        if not chunks:
            return 0
        if vectors is None:
            vectors = self.embeddings.embed_documents([c.page_content for c in chunks])
        now = datetime.now(timezone.utc)
        ops = []
        for i, (chunk, vec) in enumerate(zip(chunks, vectors)):
            source = os.path.basename(str(chunk.metadata.get('source', 'unknown')))
            chunk_id = chunk_ids[i] if chunk_ids else f"{source}#{now.timestamp()}#{i}"
            ops.append(ReplaceOne({"chunkId": chunk_id}, {
                "chunkId": chunk_id,
                "text": chunk.page_content,
                "source": source,
                "metadata": chunk.metadata,
                "embedding": to_bson_vector(vec),
                "createdAt": now,
            }, upsert=True))
        self.knowledge_col.bulk_write(ops, ordered=False)
        return len(ops)

    def add_documents(self, texts: List[str], metadatas: Optional[List[Dict]] = None):
        """Add new documents to the shared knowledge base"""
        if not self.is_initialized:
            raise Exception("RAG Service not initialized")

        documents = [Document(page_content=text, metadata=meta or {})
                     for text, meta in zip(texts, metadatas or [{}] * len(texts))]
        chunks = self.splitter.split_documents(documents)
        return self._insert_knowledge_chunks(chunks)

    # ---------- Patient's own uploaded reports ----------

    def add_user_document(self, user_id: str, document_id: str, text: str,
                          document_type: str = 'medical_document',
                          metadata: Optional[Dict[str, Any]] = None) -> int:
        """Chunk + embed one uploaded report and store it for this user only.
        Re-running for the same document replaces its old chunks."""
        if not self.is_initialized:
            raise Exception("RAG Service not initialized")
        if not user_id or not document_id or not text:
            raise ValueError("user_id, document_id and text are required")

        user_id, document_id = str(user_id), str(document_id)
        metadata = metadata or {}
        chunks = self.splitter.split_text(text)
        vectors = self.embeddings.embed_documents(chunks) if chunks else []
        now = datetime.now(timezone.utc)

        self.user_docs_col.delete_many({"userId": user_id, "documentId": document_id})
        if chunks:
            self.user_docs_col.insert_many([{
                "userId": user_id,
                "documentId": document_id,
                "documentType": document_type,
                "chunkIndex": i,
                "text": chunk,
                "fileName": metadata.get('fileName'),
                "fileKey": metadata.get('fileKey'),
                "uploadDate": metadata.get('uploadDate'),
                "metadata": metadata,
                "embedding": to_bson_vector(vec),
                "createdAt": now,
            } for i, (chunk, vec) in enumerate(zip(chunks, vectors))])
        return len(chunks)

    def delete_user_document(self, user_id: str, document_id: Optional[str] = None) -> int:
        """Remove all chunks of one uploaded report, or of every report of this patient"""
        query = {"userId": str(user_id)}
        if document_id:
            query["documentId"] = str(document_id)
        return self.user_docs_col.delete_many(query).deleted_count

    # ---------- Retrieval ----------

    def _vector_search(self, collection, query_vector: List[float], top_k: int,
                       filter_: Optional[Dict[str, Any]] = None) -> List[Dict[str, Any]]:
        stage: Dict[str, Any] = {
            "index": VECTOR_INDEX_NAME,
            "path": "embedding",
            "queryVector": query_vector,
            "numCandidates": max(50, top_k * 20),
            "limit": top_k,
        }
        if filter_:
            stage["filter"] = filter_
        pipeline = [
            {"$vectorSearch": stage},
            {"$project": {"embedding": 0, "score": {"$meta": "vectorSearchScore"}}},
        ]
        try:
            return list(collection.aggregate(pipeline))
        except OperationFailure as e:
            # e.g. the vector index is still being built right after first start
            print(f"⚠️ Vector search on {collection.name} failed: {e}")
            return []

    @staticmethod
    def _cosine_from_score(score: float) -> float:
        # Atlas cosine score = (1 + cosine) / 2  ->  convert back to cosine similarity
        return round(2 * float(score) - 1, 4)

    def retrieve_context(self, query: str, top_k: int = TOP_K_RESULTS) -> List[Dict[str, Any]]:
        """Retrieve relevant shared medical knowledge for a query"""
        if not self.is_initialized:
            raise Exception("RAG Service not initialized")

        query_vector = self.embeddings.embed_query(query)
        results = self._vector_search(self.knowledge_col, query_vector, top_k)
        return [{
            "content": r.get("text", ""),
            "metadata": {**(r.get("metadata") or {}), "source": r.get("source")},
            "relevance_score": self._cosine_from_score(r["score"]),
        } for r in results]

    def retrieve_user_context(self, user_id: str, query: str,
                              top_k: int = TOP_K_USER_RESULTS) -> List[Dict[str, Any]]:
        """Retrieve chunks from THIS user's uploaded reports only"""
        if not self.is_initialized:
            raise Exception("RAG Service not initialized")
        if not user_id:
            return []

        query_vector = self.embeddings.embed_query(query)
        results = self._vector_search(self.user_docs_col, query_vector, top_k,
                                      filter_={"userId": {"$eq": str(user_id)}})
        return [{
            "content": r.get("text", ""),
            "metadata": {
                "documentId": r.get("documentId"),
                "documentType": r.get("documentType"),
                "fileName": r.get("fileName"),
                "uploadDate": r.get("uploadDate"),
            },
            "relevance_score": self._cosine_from_score(r["score"]),
        } for r in results]

    def search(self, query: str, user_id: Optional[str] = None) -> Dict[str, List[Dict[str, Any]]]:
        """What the medical library and this patient's own reports say about a question"""
        knowledge = [d for d in self.retrieve_context(query) if d['relevance_score'] > KNOWLEDGE_MIN_SIMILARITY]
        reports = self.retrieve_user_context(user_id, query) if user_id else []
        return {
            "knowledge": knowledge,
            "reports": [d for d in reports if d['relevance_score'] > USER_DOC_MIN_SIMILARITY],
        }

    def get_stats(self) -> Dict[str, Any]:
        """Get statistics about the RAG service"""
        if not self.is_initialized:
            return {"status": "not_initialized"}
        
        return {
            "status": "initialized",
            "vector_store": "mongodb_atlas",
            "database": MONGODB_VECTOR_DB,
            "document_count": self.knowledge_col.estimated_document_count(),
            "user_report_chunks": self.user_docs_col.estimated_document_count(),
            "embedding_model": EMBEDDING_MODEL,
            "knowledge_base_path": KNOWLEDGE_BASE_PATH
        }


# Singleton instance
rag_service = RAGService()
