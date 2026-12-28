# Nalvia - Healthcare Platform

A healthcare platform for patients, doctors and admins with AI-assisted skin-disease detection, a RAG-based medical assistant, appointment booking and video consultations.

## Project structure

```
MINI_FULL/
├── careai_frontend/    React + TypeScript frontend (Vite, Tailwind, shadcn/ui)   :8080
├── careai_backend/     Node.js + Express + MongoDB API                           :5086
│   └── scripts/        Start and stop all three services (Windows)
├── careai_ml/          Python FastAPI service: skin-disease model + RAG          :5000
│   ├── models/         Trained model files (not in git)
│   └── knowledge_base/ Medical documents indexed for RAG
└── docs/               Feature documentation
```

## Features

- **Patients:** Nalan, the personal health chat with photo, document and voice input ([docs/RAG.md](docs/RAG.md)), skin-disease prediction from a photo, doctor search, appointment booking, video consultations, health log, medical documents with OCR.
- **Doctors:** appointment and patient-request management, availability, consultation logs, Nalan as a clinical assistant that knows the records of the patients booked now ([docs/RAG.md](docs/RAG.md)), profile review and approval.
- **Admins:** dashboard and reports, doctor/patient/appointment management, notifications, ratings, system settings.

## Prerequisites

- Node.js 18+
- Python 3.10+
- MongoDB running locally (default `mongodb://127.0.0.1:27017/nalvia`)
- Optional: Groq API key (AI assistants), Brevo API key (emails), Firebase service account (Google sign-in)

## Setup

### 1. Backend
```bash
cd careai_backend
npm install
cp .env.example .env      # fill in JWT_SECRET, MongoDB, Brevo, API keys, etc.
npm run seed              # create the initial admin and sample doctors
```

### 2. Frontend
```bash
cd careai_frontend
npm install
# Optional: cp .env.example .env to change the API URLs
```

### 3. ML service
```bash
cd careai_ml
python -m venv venv
.\venv\Scripts\activate          # Windows  (Linux/macOS: source venv/bin/activate)
pip install -r requirements.txt
cp .env.example .env              # add GROQ_API_KEY for RAG features
```

The skin model (`careai_ml/models/skin_disease_model.onnx`, EfficientNet-B0, 23 DermNet classes) and the embedding model (`careai_ml/models/embeddings/`) run with ONNX Runtime. Model files are not stored in git; retrain with `careai_ml/training/skin_model_training.ipynb` on Kaggle.

## Running

On Windows, start everything at once:
```powershell
.\careai_backend\scripts\start-services.ps1   # opens one window per service
.\careai_backend\scripts\stop-services.ps1    # frees ports 5086, 5000 and 8080
```

Or run each service manually:
```bash
cd careai_backend  && npm run dev                    # http://localhost:5086
cd careai_ml       && fastapi dev main.py --port 5000  # http://localhost:5000 (API docs at /docs)
cd careai_frontend && npm run dev                    # http://localhost:8080
```

## Backend scripts

| Command | Purpose |
|---|---|
| `npm run dev` | Start the API with auto-reload |
| `npm run build` / `npm start` | Compile to `dist/` and run it |
| `npm run seed` | Create the initial admin and sample doctors |
| `npm run admin:super -- <email>` | Grant super-admin rights to an existing admin |
| `npm run test:email` | Send a test email through Brevo |
| `npm run check:incomplete` | List doctors with incomplete profiles |
| `npm run cleanup:doctors` | Delete incomplete doctor accounts past the deadline |
| `npm run cleanup:warnings` | Only send deadline warning emails |

## Accounts

- **Forgot password**: `/forgot-password` emails a 6-digit code, also for people who signed up with Google. An email or username that is not registered is refused.
- **Change password**: the current password is checked first. Every other device is signed out.
- **Delete account** (patient and doctor profile): confirmed with an emailed code. `deleteAccount` in
  `careai_backend/src/services/accountService.ts` removes the MongoDB records, every version of the report files in
  Backblaze, the searchable report text, the Cloudinary photo and the Firebase sign-in. Removing a user as an admin
  uses the same function. For patients with reports the ML service must be running.
- Emails are described in [docs/EMAIL_SETUP.md](docs/EMAIL_SETUP.md).

## ML service API

FastAPI app in `careai_ml/main.py`. Routes marked *backend* need the `X-Internal-Key` header (`ML_SERVICE_API_KEY`), so only the Node backend can call them.

| Endpoint | Caller | Description |
|---|---|---|
| `GET /api/health` | anyone | Service, model and RAG status |
| `POST /api/predict` | browser | Skin-disease prediction (multipart `image`, PNG/JPEG, max 10MB) |
| `POST /api/rag/search` | backend | Passages for a patient's question (knowledge base + the patient's own reports) |
| `POST /read-file` | backend | Text of a photo, PDF, Word or text file a patient sent |
| `POST /store-document`, `/delete-document` | backend | Add or remove a patient's report in the vector database |

Deploy to FastAPI Cloud from `careai_ml/` with `fastapi deploy` (files listed in `.fastapicloudignore` are not uploaded).

## Documentation

- [Architecture](docs/ARCHITECTURE.md)
- [RAG assistant](docs/RAG.md)
- [Video consultations](docs/VIDEO_CONSULTATION.md)
- [Doctor profile review and approval](docs/DOCTOR_APPROVAL.md)
- [Doctor auto-deletion](docs/DOCTOR_AUTO_DELETION.md)
- [Medical documents OCR](docs/MEDICAL_DOCUMENTS_OCR.md)
- [Email setup](docs/EMAIL_SETUP.md)

## Security

Never commit `.env` files, `firebase-service-account.json`, API keys or model files; they are covered by `.gitignore`.

## Disclaimer

This system is for educational and informational purposes only and does not replace professional medical advice, diagnosis or treatment.
