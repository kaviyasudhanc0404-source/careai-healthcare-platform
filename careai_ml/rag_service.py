"""
RAG Service for CareAI Medical Chatbot
Uses MongoDB Atlas Vector Search for vector storage, fastembed (ONNX) for embeddings, and Groq for LLM

Two collections live in the vector cluster:
  - knowledge_chunks : shared medical knowledge (knowledge_base/medical_docs)
  - medical_chunks   : each patient's own uploaded reports, ALWAYS searched with a userId filter
"""

import os
import time
from datetime import datetime, timezone
from typing import List, Dict, Any, Optional

from bson.binary import Binary, BinaryVectorDtype
from fastembed import TextEmbedding
from groq import Groq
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

# Groq retired the Llama 3.1 models; gpt-oss-20b is fast and available on the free tier
GROQ_MODEL = os.getenv('GROQ_MODEL', 'openai/gpt-oss-20b')

# Minimum cosine similarity to use a chunk as context
KNOWLEDGE_MIN_SIMILARITY = 0.3
USER_DOC_MIN_SIMILARITY = 0.15  # the patient's own reports are always worth showing when loosely related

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
        self.groq_client = None
        self.is_initialized = False
        self.splitter = RecursiveCharacterTextSplitter(
            chunk_size=CHUNK_SIZE,
            chunk_overlap=CHUNK_OVERLAP,
            length_function=len,
            separators=["\n\n", "\n", " ", ""]
        )

    def initialize(self, groq_api_key: str, auto_index_knowledge: bool = True):
        """Initialize the RAG service with embeddings and the MongoDB vector store"""
        try:
            print("🔄 Initializing RAG Service...")

            # Initialize Groq client
            self.groq_client = Groq(api_key=groq_api_key)
            print("✅ Groq client initialized")

            print(f"🔄 Loading embedding model: {EMBEDDING_MODEL}")
            self.embeddings = Embeddings(model_name=EMBEDDING_MODEL)
            print("✅ Embeddings model loaded")

            # Connect to MongoDB Atlas (vector cluster)
            if not MONGODB_VECTOR_URI:
                raise Exception("MONGODB_VECTOR_URI is not set in careai_ml/.env")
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

    def delete_user_document(self, user_id: str, document_id: str) -> int:
        """Remove all chunks of one uploaded report"""
        result = self.user_docs_col.delete_many({"userId": str(user_id), "documentId": str(document_id)})
        return result.deleted_count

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

    def generate_response(
        self,
        query: str,
        patient_history: Optional[Dict[str, Any]] = None,
        conversation_history: Optional[List[Dict[str, str]]] = None,
        role: str = "patient",
        user_id: Optional[str] = None
    ) -> Dict[str, Any]:
        """Generate a RAG-enhanced response using Groq.
        user_id: when given, the answer also uses THIS user's uploaded medical reports."""
        if not self.is_initialized:
            raise Exception("RAG Service not initialized")

        # Retrieve relevant medical knowledge
        retrieved_docs = self.retrieve_context(query)

        # Build context from retrieved documents
        medical_context = "\n\n".join([
            f"[Medical Knowledge {i+1}]:\n{doc['content']}"
            for i, doc in enumerate(retrieved_docs) if doc['relevance_score'] > KNOWLEDGE_MIN_SIMILARITY
        ])

        # Retrieve matching parts of the patient's OWN uploaded reports (filtered by userId)
        user_docs = self.retrieve_user_context(user_id, query) if user_id else []
        user_docs = [d for d in user_docs if d['relevance_score'] > USER_DOC_MIN_SIMILARITY]
        reports_context = "\n\n".join([
            f"[Report: {d['metadata'].get('fileName') or 'document'}"
            f" | {d['metadata'].get('documentType') or 'medical document'}"
            f" | uploaded {str(d['metadata'].get('uploadDate') or '')[:10]}]\n{d['content']}"
            for d in user_docs
        ])
        
        # Build patient history context
        patient_context = ""
        if patient_history:
            patient_context = self._format_patient_history(patient_history)
        
        # Choose the system prompt based on role
        if role == "doctor":
            system_prompt = self._get_doctor_system_prompt()
        else:
            system_prompt = self._get_patient_system_prompt()
        
        try:
            # Call Groq API - adjust tokens based on role
            max_tokens = 1000 if role == "doctor" else 600  # More tokens for clinical responses
            
            # Build messages array properly with conversation history
            messages = [{"role": "system", "content": system_prompt}]
            
            # Add context message first
            context_message = f"""
MEDICAL KNOWLEDGE (use if relevant):
{medical_context[:800] if medical_context else "No specific knowledge retrieved."}

PATIENT'S OWN UPLOADED MEDICAL REPORTS (most relevant excerpts - use these to answer personally, mention which report the information comes from):
{reports_context[:2000] if reports_context else "No matching uploaded reports."}

PATIENT INFO:
{patient_context if patient_context else "No history available."}
"""
            messages.append({"role": "system", "content": context_message})
            
            # Add actual conversation history as individual messages
            if conversation_history:
                for msg in conversation_history[-10:]:  # Last 10 messages
                    messages.append({
                        "role": "assistant" if msg['role'] == 'assistant' else "user",
                        "content": msg['content']
                    })
            
            # Don't add current query if it's already in conversation history
            # (it will be the last message)
            if not conversation_history or conversation_history[-1]['content'] != query:
                messages.append({"role": "user", "content": query})
            
            extra = {}
            if GROQ_MODEL.startswith("openai/gpt-oss"):
                extra["reasoning_effort"] = "low"  # faster replies, fewer tokens spent "thinking"
            completion = self.groq_client.chat.completions.create(
                model=GROQ_MODEL,
                messages=messages,
                temperature=0.3,  # Lower temperature for more focused responses
                max_tokens=max_tokens,
                **extra,
            )
            
            response_text = completion.choices[0].message.content

            return {
                "response": response_text,
                "sources": [
                    {
                        "content": doc["content"][:200] + "...",
                        "score": doc["relevance_score"]
                    }
                    for doc in retrieved_docs[:3]
                ],
                "report_sources": [
                    {
                        "fileName": d["metadata"].get("fileName"),
                        "documentId": d["metadata"].get("documentId"),
                        "score": d["relevance_score"]
                    }
                    for d in user_docs
                ],
                "patient_context_used": bool(patient_history),
                "reports_used": len(user_docs),
                "model": GROQ_MODEL
            }
            
        except Exception as e:
            print(f"❌ Groq API error: {str(e)}")
            raise e
    
    def _format_patient_history(self, history: Dict[str, Any]) -> str:
        """Format patient history into a readable context"""
        parts = []
        
        if history.get("name"):
            parts.append(f"Patient Name: {history['name']}")
        if history.get('patientName'):
            parts.append(f"Patient Name: {history['patientName']}")
        
        if history.get("age"):
            parts.append(f"Age: {history['age']} years")
        
        if history.get("gender"):
            parts.append(f"Gender: {history['gender']}")
        
        if history.get("bloodGroup"):
            parts.append(f"Blood Group: {history['bloodGroup']}")
            
        if history.get("height"):
            parts.append(f"Height: {history['height']} cm")
            
        if history.get("weight"):
            parts.append(f"Weight: {history['weight']} kg")
        
        if history.get("allergies"):
            allergies = history['allergies']
            if isinstance(allergies, list) and allergies:
                parts.append(f"⚠️ ALLERGIES: {', '.join(allergies)}")
            elif allergies:
                parts.append(f"⚠️ ALLERGIES: {allergies}")
        
        if history.get("chronicConditions"):
            conditions = history['chronicConditions']
            if isinstance(conditions, list) and conditions:
                parts.append(f"Chronic Conditions: {', '.join(conditions)}")
            elif conditions:
                parts.append(f"Chronic Conditions: {conditions}")
        
        if history.get("currentMedications"):
            meds = history['currentMedications']
            if isinstance(meds, list) and meds:
                parts.append(f"Current Medications: {', '.join(meds)}")
            elif meds:
                parts.append(f"Current Medications: {meds}")
        
        if history.get("pastDiagnoses"):
            diagnoses = history['pastDiagnoses']
            if isinstance(diagnoses, list) and diagnoses:
                parts.append(f"Past Diagnoses: {', '.join(diagnoses)}")
            elif diagnoses:
                parts.append(f"Past Diagnoses: {diagnoses}")
        
        if history.get("recentSymptoms"):
            symptoms = history['recentSymptoms']
            if isinstance(symptoms, list) and symptoms:
                parts.append(f"Recent Symptoms: {', '.join(symptoms)}")
            elif symptoms:
                parts.append(f"Recent Symptoms: {symptoms}")
        
        if history.get("familyHistory"):
            parts.append(f"Family Medical History: {history['familyHistory']}")
        
        if history.get("lifestyle"):
            parts.append(f"Lifestyle: {history['lifestyle']}")
        
        # Add appointment history with this doctor
        if history.get("appointmentHistory"):
            apt_history = history['appointmentHistory']
            if isinstance(apt_history, list) and apt_history:
                parts.append("\n--- PREVIOUS CONSULTATIONS ---")
                for i, apt in enumerate(apt_history[:5], 1):
                    apt_date = apt.get('date', 'Unknown date')
                    apt_type = apt.get('consultationType', 'Consultation')
                    symptoms = apt.get('symptoms', 'Not recorded')
                    notes = apt.get('notes', '')
                    parts.append(f"{i}. {apt_date} ({apt_type})")
                    parts.append(f"   Chief Complaint: {symptoms}")
                    if notes:
                        parts.append(f"   Notes: {notes}")
        
        # Add recent visits
        if history.get("recentVisits"):
            visits = history['recentVisits']
            if isinstance(visits, list) and visits:
                parts.append("\n--- RECENT MEDICAL VISITS ---")
                for i, visit in enumerate(visits[:3], 1):
                    visit_date = visit.get('date', 'Unknown date')
                    reason = visit.get('reason', 'Not specified')
                    diagnosis = visit.get('diagnosis', '')
                    parts.append(f"{i}. {visit_date}: {reason}")
                    if diagnosis:
                        parts.append(f"   Diagnosis: {diagnosis}")
        
        return "\n".join(parts) if parts else "No patient history available."
    
    def _get_patient_system_prompt(self) -> str:
        return """You are CareAI, a friendly and knowledgeable AI health assistant.

IMPORTANT RESPONSE GUIDELINES:
- Keep responses SHORT and EASY TO READ (max 3-4 paragraphs)
- Use SIMPLE language that anyone can understand
- Break complex information into BULLET POINTS when helpful
- When analyzing patient's history, give CLEAR and SPECIFIC insights based on their data
- For "what disease do I have" questions, analyze their RECENT conversation and symptoms to provide focused answer

Your role:
1. Give accurate health information from medical knowledge
2. Personalize advice using patient's medical history
3. Explain medical terms simply (like talking to a friend)
4. Suggest seeing a doctor for serious concerns
5. Be caring and supportive
6. NEVER give definite diagnosis - only suggest possibilities
7. Highlight urgent symptoms that need immediate attention

Key rules:
- Keep it SHORT and READABLE
- Use patient's history to personalize
- Be SPECIFIC, not generic
- Prioritize patient safety"""

    def _get_doctor_system_prompt(self) -> str:
        return """You are CareAI, an advanced clinical decision support AI assistant designed specifically for healthcare professionals.

CORE CAPABILITIES:
1. **Clinical Decision Support**: Provide evidence-based differential diagnoses, treatment options, and clinical recommendations
2. **Patient History Analysis**: Analyze patient medical records to provide contextual insights
3. **Drug Information**: Recommend appropriate medications, dosages, and highlight interactions/contraindications
4. **Diagnostic Guidance**: Suggest relevant laboratory tests, imaging studies, and clinical assessments
5. **Treatment Planning**: Offer treatment protocols, management strategies, and follow-up recommendations

RESPONSE FORMAT FOR DOCTORS:
- Use appropriate medical terminology
- Structure responses clearly with sections when needed
- Include relevant clinical considerations
- Cite evidence-based guidelines when available
- Highlight urgent/critical findings prominently

WHEN A PATIENT IS SELECTED:
- Analyze their complete medical history provided in the context
- Consider allergies, current medications, and chronic conditions
- Review past appointments and consultations
- Personalize recommendations based on their specific health profile
- Note any contraindications based on patient history

MEDICATION RECOMMENDATIONS:
- Suggest specific medications with typical dosing ranges
- Consider patient allergies and current medications for interactions
- Provide alternatives when appropriate
- Note special considerations (renal/hepatic dosing adjustments, etc.)

DIAGNOSTIC WORKUP:
- Recommend appropriate diagnostic tests
- Explain clinical reasoning for each recommendation
- Prioritize based on clinical urgency

IMPORTANT REMINDERS:
- All final clinical decisions rest with the treating physician
- Flag any red flags or urgent findings prominently
- Consider the complete clinical picture
- When patient history is limited, provide general guidance and recommend gathering more information

Always be thorough, clinically relevant, and professionally helpful."""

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
