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

- Node.js 22+
- Python 3.10+
- MongoDB running locally (default `mongodb://127.0.0.1:27017/nalvia`)
- Optional: Groq API key (AI assistants), Brevo API key (emails), Firebase service account (Google sign-in)

## Setup

### 1. Backend
```bash
cd careai_backend
npm install
cp .env.example .env      # fill in JWT_SECRET, MongoDB, Brevo, API keys, etc.
npm run seed -- you@example.com   # first admin (password is shown once), and sample doctors while developing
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
| `npm run seed -- <email>` | Create the first admin with a random password, and sample doctors in development |
| `npm run admin:super -- <email>` | Grant super-admin rights to an existing admin |
| `npm run test:email` | Send a test email through Brevo |
| `npm run check:incomplete` | List doctors with incomplete profiles |
| `npm run cleanup:doctors` | Delete incomplete doctor accounts past the deadline |
| `npm run cleanup:warnings` | Only send deadline warning emails |

## Accounts

- **Forgot password**: `/forgot-password` emails a 6-digit code, also for people who signed up with Google. An email or username that is not registered is refused.
- **Change password**: the current password is checked first. Every other device is signed out.
- **Change email**: needs the password and a 6-digit code sent to the new address. The old address is told about it.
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

| Area | How it is protected |
|---|---|
| Signing in | Wrong details always get the same answer. Tries are limited. Passwords are stored as bcrypt hashes and never leave the database layer. |
| Sessions | The signed token holds only the user id. Role and block are read from the account on every request, so blocking works at once. |
| Access | Patients reach only their own data. A doctor sees a patient's record only while a visit is booked. Admins do not see health data. |
| Input | `middleware/safeInput.ts` refuses database commands and impossible ids, `lib/input.ts` cleans every field, `middleware/upload.ts` checks what a file really is. |
| Errors | `middleware/errors.ts` is the only place that answers with an error. Internal details stay in the log. |
| Browser | `vite.config.ts` writes a Content Security Policy into the build, `vercel.json` adds the other headers. |
| Limits | `lib/rateLimit.ts` counts in memory, so run one backend instance. More instances need a shared store such as Redis. |

### Before going live

1. Backend: `NODE_ENV=production`, `CORS_ORIGIN` and `FRONTEND_URL` with the address of the website, a new `JWT_SECRET`, and
   `ML_SERVICE_API_KEY`. The server does not start without them.
2. ML service: the same `ML_SERVICE_API_KEY`, and `CORS_ORIGINS` with the address of the website.
3. Frontend: `VITE_API_URL` and `VITE_ML_API_URL` with the https addresses, set before the build (the security policy contains them).
4. Check `TRUST_PROXY_HOPS` on the hosting service (see `careai_backend/.env.example`). Limits per visitor depend on it.
5. In MongoDB Atlas allow only the addresses of the servers, and give the database user access to this database only.

Never commit `.env` files, `firebase-service-account.json`, API keys or model files; they are covered by `.gitignore`.

## Disclaimer

This system is for educational and informational purposes only and does not replace professional medical advice, diagnosis or treatment.
