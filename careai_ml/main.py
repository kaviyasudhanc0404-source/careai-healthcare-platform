"""Nalvia ML service (FastAPI): skin-disease prediction, and search and file reading for the assistant.

Run locally:   fastapi dev main.py --port 5000
Deploy:        fastapi deploy
"""
import hmac
import os
import threading
from contextlib import asynccontextmanager
from typing import Any, Optional

from dotenv import load_dotenv

load_dotenv()

from fastapi import APIRouter, Depends, FastAPI, File, Header, HTTPException, UploadFile  # noqa: E402
from fastapi.exceptions import RequestValidationError  # noqa: E402
from fastapi.middleware.cors import CORSMiddleware  # noqa: E402
from fastapi.responses import JSONResponse  # noqa: E402
from groq import RateLimitError  # noqa: E402
from pydantic import BaseModel  # noqa: E402
from starlette.exceptions import HTTPException as StarletteHTTPException  # noqa: E402

import skin_model  # noqa: E402
from file_reader import UnreadableFile, read_file  # noqa: E402
from rag_service import rag_service  # noqa: E402

# Shared secret with the Node backend. RAG and patient-document routes carry user data,
# so only the backend may call them (header X-Internal-Key).
INTERNAL_API_KEY = os.getenv('ML_SERVICE_API_KEY', '')
RUNNING_IN_CLOUD = bool(os.getenv('FASTAPICLOUD_DEPLOYMENT_ID'))
# Origins allowed to call /api/predict from the browser (comma-separated), e.g. https://nalvia.vercel.app
CORS_ORIGINS = [o.strip() for o in os.getenv('CORS_ORIGINS', 'http://localhost:8080').split(',') if o.strip()]
MAX_IMAGE_BYTES = 10 * 1024 * 1024
IMAGE_EXTENSIONS = ('.png', '.jpg', '.jpeg')
# /api/predict is open to everybody and one photo is checked at a time. Only this many may wait, so a flood of
# photos cannot take the memory and the threads the backend's requests need.
predictions = threading.BoundedSemaphore(8)


@asynccontextmanager
async def lifespan(_app: FastAPI):
    skin_model.load_model()
    if not os.getenv('GROQ_API_KEY'):
        print('⚠️ GROQ_API_KEY not set - photos and scanned PDFs cannot be read')
    try:
        rag_service.initialize()
    except Exception as e:
        print(f'⚠️ RAG disabled: {e}')
    yield


# The API pages (/docs) are for development only
app = FastAPI(title='Nalvia ML Service', lifespan=lifespan, **({'docs_url': None, 'redoc_url': None, 'openapi_url': None} if RUNNING_IN_CLOUD else {}))
app.add_middleware(CORSMiddleware, allow_origins=CORS_ORIGINS, allow_methods=['GET', 'POST'])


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
    return JSONResponse({'error': 'Something went wrong. Please try again.'}, status_code=500)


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
    if not predictions.acquire(blocking=False):
        raise HTTPException(503, 'Many photos are being checked right now. Please try again in a minute.')
    try:
        return {'success': True, 'prediction': skin_model.predict(data)}
    except ValueError as e:
        raise HTTPException(400, str(e))
    finally:
        predictions.release()


# ---------------- Backend only ----------------

def require_backend(x_internal_key: Optional[str] = Header(default=None)):
    if not INTERNAL_API_KEY:
        raise HTTPException(503, 'ML_SERVICE_API_KEY is not configured')
    if not hmac.compare_digest((x_internal_key or '').encode(), INTERNAL_API_KEY.encode()):
        raise HTTPException(403, 'Forbidden')


def require_rag():
    if not rag_service.is_initialized:
        raise HTTPException(503, 'RAG service not initialized')


backend = APIRouter(dependencies=[Depends(require_backend), Depends(require_rag)])


class Search(BaseModel):
    query: str
    # The logged-in patient, or the patient of a doctor's current visit; the backend has checked both
    userId: Optional[str] = None


class StoreDocument(BaseModel):
    userId: str
    documentId: str
    text: str
    documentType: str = 'medical_document'
    metadata: dict[str, Any] = {}


class DeleteDocument(BaseModel):
    userId: str
    documentId: str | None = None  # missing: every document of this patient


@backend.post('/api/rag/search')
def search(body: Search):
    """Passages for a question: medical library plus this patient's own reports."""
    return rag_service.search(body.query, body.userId)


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
    """Remove one of a patient's documents, or all of them, from the vector database."""
    deleted = rag_service.delete_user_document(body.userId, body.documentId)
    return {'success': True, 'deleted_chunks': deleted}


@app.post('/read-file', dependencies=[Depends(require_backend)])
def read_sent_file(file: UploadFile = File(...)):
    """Text of a photo, PDF, Word or text file sent to Nalan or saved in Records. Nothing is stored here."""
    data = file.file.read(MAX_IMAGE_BYTES + 1)
    if len(data) > MAX_IMAGE_BYTES:
        raise HTTPException(413, 'The file must be smaller than 10 MB')
    try:
        return {'text': read_file(data, file.content_type or '')}
    except UnreadableFile as e:
        raise HTTPException(422, str(e))
    except RateLimitError:
        raise HTTPException(429, 'Too many pictures are being read right now')


app.include_router(backend)
