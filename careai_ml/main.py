"""CareAI ML service (FastAPI): skin-disease prediction and the RAG medical assistant.

Run locally:   fastapi dev main.py --port 5000
Deploy:        fastapi deploy
"""
import hmac
import os
from contextlib import asynccontextmanager
from typing import Any, Optional

from dotenv import load_dotenv

load_dotenv()

from fastapi import APIRouter, Depends, FastAPI, File, Header, HTTPException, UploadFile  # noqa: E402
from fastapi.exceptions import RequestValidationError  # noqa: E402
from fastapi.middleware.cors import CORSMiddleware  # noqa: E402
from fastapi.responses import JSONResponse  # noqa: E402
from pydantic import BaseModel  # noqa: E402
from starlette.exceptions import HTTPException as StarletteHTTPException  # noqa: E402

import skin_model  # noqa: E402
from rag_service import rag_service  # noqa: E402

# Shared secret with the Node backend. RAG and patient-document routes carry user data,
# so only the backend may call them (header X-Internal-Key).
INTERNAL_API_KEY = os.getenv('ML_SERVICE_API_KEY', '')
RUNNING_IN_CLOUD = bool(os.getenv('FASTAPICLOUD_DEPLOYMENT_ID'))
# Origins allowed to call /api/predict from the browser (comma-separated), e.g. https://careai.vercel.app
CORS_ORIGINS = [o.strip() for o in os.getenv('CORS_ORIGINS', '*').split(',') if o.strip()]
MAX_IMAGE_BYTES = 10 * 1024 * 1024
IMAGE_EXTENSIONS = ('.png', '.jpg', '.jpeg')


@asynccontextmanager
async def lifespan(_app: FastAPI):
    skin_model.load_model()
    groq_api_key = os.getenv('GROQ_API_KEY')
    if not groq_api_key:
        print('⚠️ GROQ_API_KEY not set - RAG features disabled')
    else:
        try:
            rag_service.initialize(groq_api_key)
        except Exception as e:
            print(f'⚠️ RAG disabled: {e}')
    yield


app = FastAPI(title='CareAI ML Service', lifespan=lifespan)
app.add_middleware(CORSMiddleware, allow_origins=CORS_ORIGINS, allow_methods=['*'], allow_headers=['*'])


# The backend and frontend read errors as {"error": "..."}
@app.exception_handler(StarletteHTTPException)
async def http_error(_request, exc: StarletteHTTPException):
    return JSONResponse({'error': exc.detail}, status_code=exc.status_code)


@app.exception_handler(RequestValidationError)
async def validation_error(_request, exc: RequestValidationError):
    first = exc.errors()[0]
    field = '.'.join(str(part) for part in first['loc'][1:]) or 'body'
    return JSONResponse({'error': f"{field}: {first['msg']}"}, status_code=400)


@app.exception_handler(Exception)
async def unexpected_error(_request, exc: Exception):
    print(f'❌ {type(exc).__name__}: {exc}')
    return JSONResponse({'error': f'ML service error: {exc}'}, status_code=500)


# ---------------- Public ----------------

@app.get('/api/health')
def health():
    return {'status': 'ok', 'model_loaded': skin_model.is_loaded(), 'rag_enabled': rag_service.is_initialized}


@app.post('/api/predict')
def predict(image: UploadFile = File(...)):
    """Skin-disease prediction for an uploaded PNG/JPEG image (called by the browser)."""
    if not skin_model.is_loaded():
        raise HTTPException(503, 'Model not loaded. Please ensure the model file exists.')
    if not (image.filename or '').lower().endswith(IMAGE_EXTENSIONS):
        raise HTTPException(400, 'Invalid file type. Only PNG, JPG, and JPEG are allowed.')
    data = image.file.read(MAX_IMAGE_BYTES + 1)
    if len(data) > MAX_IMAGE_BYTES:
        raise HTTPException(413, 'Image size should be less than 10MB')
    try:
        return {'success': True, 'prediction': skin_model.predict(data)}
    except ValueError as e:
        raise HTTPException(400, str(e))


# ---------------- Backend only ----------------

def require_backend(x_internal_key: Optional[str] = Header(default=None)):
    if not INTERNAL_API_KEY:
        if RUNNING_IN_CLOUD:
            raise HTTPException(503, 'ML_SERVICE_API_KEY is not configured')
        return  # local development without a key
    if not hmac.compare_digest(x_internal_key or '', INTERNAL_API_KEY):
        raise HTTPException(403, 'Forbidden')


def require_rag():
    if not rag_service.is_initialized:
        raise HTTPException(503, 'RAG service not initialized')


backend = APIRouter(dependencies=[Depends(require_backend), Depends(require_rag)])


class PatientQuery(BaseModel):
    query: str
    patientHistory: Optional[dict[str, Any]] = None
    conversationHistory: Optional[list[dict[str, Any]]] = None
    userId: Optional[str] = None  # set by the backend from the logged-in patient's token


class DoctorChat(BaseModel):
    message: str
    conversation_history: Optional[list[dict[str, Any]]] = None
    clinical_context: str = ''
    doctor_specialization: str = 'General Medicine'
    patient_context: Optional[dict[str, Any]] = None  # the selected patient's record (None = general question)


class StoreDocument(BaseModel):
    userId: str
    documentId: str
    text: str
    documentType: str = 'medical_document'
    metadata: dict[str, Any] = {}


class DeleteDocument(BaseModel):
    userId: str
    documentId: str


@backend.post('/api/rag/query')
def patient_query(body: PatientQuery):
    """Patient symptom checker: answer using the medical knowledge base and this patient's own reports."""
    result = rag_service.generate_response(
        query=body.query,
        patient_history=body.patientHistory,
        conversation_history=body.conversationHistory,
        role='patient',
        user_id=body.userId,
    )
    return {'success': True, **result}


@backend.post('/api/rag/doctor-chat')
def doctor_chat(body: DoctorChat):
    """Doctor clinical assistant, optionally focused on one patient's record."""
    has_patient = bool(body.patient_context)
    guidance = (
        "IMPORTANT: Analyze the patient's medical record and provide specific, personalized clinical guidance "
        'based on their history, conditions, medications, and past consultations.'
        if has_patient else
        'NOTE: No specific patient is selected. Provide general clinical guidance and best practices.'
    )
    query = (
        f'CLINICAL QUERY FROM {body.doctor_specialization.upper()} SPECIALIST:\n{body.message}\n\n'
        f'CLINICAL CONTEXT:\n{body.clinical_context}\n\n{guidance}'
    )

    result = rag_service.generate_response(
        query=query,
        patient_history=body.patient_context,
        conversation_history=body.conversation_history,
        role='doctor',
    )
    return {'success': True, **result}


@backend.post('/store-document')
def store_document(body: StoreDocument):
    """Chunk, embed and store a patient's uploaded medical document in the vector database."""
    chunks = rag_service.add_user_document(
        user_id=body.userId,
        document_id=body.documentId,
        text=body.text,
        document_type=body.documentType,
        metadata=body.metadata,
    )
    return {'success': True, 'document_id': body.documentId, 'chunks': chunks}


@backend.post('/delete-document')
def delete_document(body: DeleteDocument):
    """Remove all chunks of a patient's document from the vector database."""
    deleted = rag_service.delete_user_document(body.userId, body.documentId)
    return {'success': True, 'deleted_chunks': deleted}


app.include_router(backend)
