"""
Index every patient report that is already saved in the app database (MongoDB Atlas,
PatientMedicalHistory.uploadedDocuments) into the vector cluster, so the AI chat can
answer personally from reports uploaded BEFORE the move to MongoDB Vector Search.

Safe to run more than once: each document replaces its own old chunks.

Run from the careai_ml folder:
    venv\\Scripts\\python.exe scripts\\index_existing_reports.py
"""
import os
import sys
from datetime import datetime

BASE_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, BASE_DIR)
os.chdir(BASE_DIR)

from dotenv import load_dotenv, dotenv_values  # noqa: E402

load_dotenv(os.path.join(BASE_DIR, '.env'))

from pymongo import MongoClient  # noqa: E402

from rag_service import rag_service  # noqa: E402

BACKEND_ENV = os.path.join(os.path.dirname(BASE_DIR), 'careai_backend', '.env')


def build_document_text(doc: dict) -> str:
    """Same layout as buildDocumentText() in careai_backend/src/routes/medicalDocuments.ts"""
    d = doc.get('extractedData') or {}
    upload_date = doc.get('uploadDate') or datetime.utcnow()
    notes = doc.get('notes')
    lines = [
        f"Document Type: {doc.get('documentType') or 'other'}",
        f"Upload Date: {upload_date.isoformat() if hasattr(upload_date, 'isoformat') else upload_date}",
        f"File Name: {doc.get('fileName') or 'document'}",
    ]
    if notes:
        lines.append(f"Patient Notes: {notes}")
    lines += [
        "",
        f"Diagnoses: {', '.join(d.get('diagnoses') or [])}",
        f"Medications: {', '.join(d.get('medications') or [])}",
        f"Lab Results: {', '.join(d.get('labResults') or [])}",
        f"Allergies: {', '.join(d.get('allergies') or [])}",
        "",
        "Full Text:",
        d.get('rawText') or '',
    ]
    return "\n".join(lines).strip()


def main():
    app_uri = dotenv_values(BACKEND_ENV).get('MONGO_URI', '')
    if not app_uri or '127.0.0.1' in app_uri or 'localhost' in app_uri:
        print("❌ MONGO_URI in careai_backend/.env must point to MongoDB Atlas")
        return 1

    rag_service.initialize(os.getenv('GROQ_API_KEY', ''))
    app_db = MongoClient(app_uri).get_default_database()

    users = docs = chunks = 0
    for history in app_db['patientmedicalhistories'].find(
            {'uploadedDocuments.0': {'$exists': True}}, {'userId': 1, 'uploadedDocuments': 1}):
        user_id = str(history['userId'])
        users += 1
        for doc in history.get('uploadedDocuments', []):
            upload_date = doc.get('uploadDate')
            n = rag_service.add_user_document(
                user_id=user_id,
                document_id=str(doc['_id']),
                text=build_document_text(doc),
                document_type=doc.get('documentType') or 'other',
                metadata={
                    'fileName': doc.get('fileName'),
                    'fileKey': doc.get('fileKey'),
                    'uploadDate': upload_date.isoformat() if hasattr(upload_date, 'isoformat') else upload_date,
                    'extractedDiagnoses': (doc.get('extractedData') or {}).get('diagnoses', []),
                    'extractedMedications': (doc.get('extractedData') or {}).get('medications', []),
                },
            )
            docs += 1
            chunks += n

    print(f"\n✅ Indexed {docs} reports ({chunks} chunks) for {users} patients")
    stats = rag_service.get_stats()
    print(f"📊 Vector DB: {stats['document_count']} knowledge chunks, "
          f"{stats['user_report_chunks']} patient report chunks")
    return 0


if __name__ == '__main__':
    sys.exit(main())
