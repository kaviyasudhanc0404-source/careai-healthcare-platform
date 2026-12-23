# RAG (Retrieval-Augmented Generation) Implementation for CareAI

This document describes the RAG system implementation for the patient chatbot in CareAI.

## Overview

The RAG system enhances the chatbot by:
1. **Retrieving** relevant medical knowledge from documents
2. **Combining** with patient's medical history from MongoDB
3. **Generating** personalized, accurate responses using Groq LLM

## Architecture

```
┌─────────────────────────────────────────────────────────────────────┐
│                         FRONTEND (React)                            │
│  ┌─────────────────────────────────────────────────────────────┐   │
│  │     SymptomCheckerRAG.tsx (Patient Chatbot with History)    │   │
│  │  ┌──────────────┐  ┌────────────────────────────────────┐   │   │
│  │  │ Chat History │  │         Chat Interface             │   │   │
│  │  │   Sidebar    │  │  - RAG-enhanced responses          │   │   │
│  │  │ (like GPT)   │  │  - Medical knowledge sources       │   │   │
│  │  │ - Sessions   │  │  - Patient history integration     │   │   │
│  │  │ - Delete     │  │                                    │   │   │
│  │  │ - Rename     │  │                                    │   │   │
│  │  └──────────────┘  └────────────────────────────────────┘   │   │
│  └─────────────────────────────────────────────────────────────┘   │
└─────────────────────────────────────────────────────────────────────┘
                                    │
                                    ▼
┌─────────────────────────────────────────────────────────────────────┐
│                      BACKEND (Node.js/Express)                       │
│  ┌─────────────────────────────────────────────────────────────┐   │
│  │                    RAG Routes (/api/rag)                     │   │
│  │  - GET  /sessions          - List chat sessions              │   │
│  │  - GET  /sessions/:id      - Get session with messages       │   │
│  │  - POST /sessions          - Create new session              │   │
│  │  - DELETE /sessions/:id    - Delete session                  │   │
│  │  - PATCH /sessions/:id     - Rename session                  │   │
│  │  - POST /chat              - RAG-enhanced chat               │   │
│  │  - GET  /medical-history   - Get patient history             │   │
│  │  - PUT  /medical-history   - Update patient history          │   │
│  └─────────────────────────────────────────────────────────────┘   │
│                                                                      │
│  ┌─────────────────────────────────────────────────────────────┐   │
│  │                    MongoDB Models                            │   │
│  │  - ChatSession (chat history with messages)                  │   │
│  │  - PatientMedicalHistory (patient's medical data)            │   │
│  └─────────────────────────────────────────────────────────────┘   │
└─────────────────────────────────────────────────────────────────────┘
                                    │
                                    ▼
┌─────────────────────────────────────────────────────────────────────┐
│                     ML SERVICE (Python/FastAPI)                      │
│  ┌─────────────────────────────────────────────────────────────┐   │
│  │                    RAG Service Module                        │   │
│  │  ┌───────────────┐  ┌───────────────┐  ┌─────────────────┐  │   │
│  │  │ Document      │  │ Embedding     │  │ Vector Store    │  │   │
│  │  │ Loader        │  │ Model         │  │ (MongoDB Atlas  │  │   │
│  │  │ (PDF, TXT)    │  │ (fastembed,   │  │  Vector Search) │  │   │
│  │  │               │  │  MiniLM ONNX) │  │                 │  │   │
│  │  └───────────────┘  └───────────────┘  └─────────────────┘  │   │
│  │                                                              │   │
│  │  ┌───────────────────────────────────────────────────────┐  │   │
│  │  │              Groq LLM (llama-3.1-8b-instant)          │  │   │
│  │  │  - Generates responses with retrieved context          │  │   │
│  │  │  - Personalized with patient history                   │  │   │
│  │  └───────────────────────────────────────────────────────┘  │   │
│  └─────────────────────────────────────────────────────────────┘   │
│                                                                      │
│  ┌─────────────────────────────────────────────────────────────┐   │
│  │              Knowledge Base (medical_docs/)                  │   │
│  │  - common_conditions.txt                                     │   │
│  │  - medications_guide.txt                                     │   │
│  │  - emergency_guide.txt                                       │   │
│  │  - preventive_health.txt                                     │   │
│  └─────────────────────────────────────────────────────────────┘   │
└─────────────────────────────────────────────────────────────────────┘
```

## Setup Instructions

### 1. ML Service Setup

```bash
cd ml-service

# Create virtual environment
python -m venv venv

# Activate virtual environment
# Windows:
.\venv\Scripts\Activate.ps1
# Linux/Mac:
source venv/bin/activate

# Install dependencies
pip install -r requirements.txt

# Create .env file
cp .env.example .env
# Edit .env and add your GROQ_API_KEY

# Run the service
fastapi dev main.py --port 5000
```

### 2. Backend Setup

The backend automatically uses the new RAG routes. Ensure:
- MongoDB is running
- ML service URL is configured (default: http://localhost:5000)

```bash
cd backend
npm install
npm run dev
```

### 3. Frontend

The frontend automatically uses the new RAG-enhanced SymptomChecker:

```bash
cd CARE_AI
npm install
npm run dev
```

## Environment Variables

### ML Service (.env)
```env
GROQ_API_KEY=your_groq_api_key_here
EMBEDDING_MODEL=sentence-transformers/all-MiniLM-L6-v2
```

### Backend (.env)
```env
ML_SERVICE_URL=http://localhost:5000
GROQ_API_KEY=your_groq_api_key_here
```

## API Endpoints

### RAG Endpoints (ML Service - Port 5000)

| Endpoint | Method | Description |
|----------|--------|-------------|
| `/api/rag/health` | GET | Check RAG service status |
| `/api/rag/query` | POST | Query RAG with patient context |
| `/api/rag/retrieve` | POST | Retrieve documents only |
| `/api/rag/index` | POST | Index new documents |
| `/api/rag/stats` | GET | Get RAG statistics |

### RAG Endpoints (Backend - Port 5086)

| Endpoint | Method | Description |
|----------|--------|-------------|
| `/api/rag/sessions` | GET | List user's chat sessions |
| `/api/rag/sessions/:id` | GET | Get session with messages |
| `/api/rag/sessions` | POST | Create new chat session |
| `/api/rag/sessions/:id` | DELETE | Delete chat session |
| `/api/rag/sessions/:id` | PATCH | Rename chat session |
| `/api/rag/chat` | POST | Send message with RAG |
| `/api/rag/medical-history` | GET | Get patient medical history |
| `/api/rag/medical-history` | PUT | Update patient medical history |

## Features

### Chat History Sidebar
- Lists all previous chat sessions
- Sorted by most recent
- Click to load previous conversation
- Rename sessions by clicking edit icon
- Delete sessions with confirmation

### RAG-Enhanced Responses
- Retrieves relevant medical knowledge
- Considers patient's medical history
- Shows knowledge sources used
- Personalized advice based on:
  - Age, gender, blood group
  - Allergies
  - Chronic conditions
  - Current medications
  - Past diagnoses
  - Family history
  - Lifestyle factors

### Patient Medical History
Stored fields include:
- Basic info (DOB, gender, blood group, height, weight)
- Allergies
- Chronic conditions
- Current medications
- Past diagnoses
- Past surgeries
- Family history
- Lifestyle (smoking, alcohol, exercise)
- Recent symptoms
- Recent visits

## Adding Medical Documents

To add more medical knowledge:

1. Add `.txt` or `.pdf` files to `ml-service/knowledge_base/medical_docs/`
2. Restart the ML service (documents are indexed on startup)
3. Or use the `/api/rag/index` endpoint to add documents programmatically

## Tech Stack

| Component | Technology |
|-----------|------------|
| Backend | Node.js, Express, TypeScript |
| ML Service | Python, FastAPI |
| LLM | Groq API (openai/gpt-oss-20b) |
| Embeddings | fastembed (all-MiniLM-L6-v2, ONNX) |
| Vector DB | MongoDB Atlas Vector Search |
| Text splitting | langchain-text-splitters |
| Database | MongoDB |
| Frontend | React, TypeScript, TailwindCSS |

## Troubleshooting

### RAG Service Not Initializing
- Check GROQ_API_KEY is set correctly
- Ensure all dependencies are installed: `pip install -r requirements.txt`
- Check Python version (3.9+ recommended)

### Slow First Response
- First query may take longer as embedding model loads
- Subsequent queries will be faster

### No Documents Retrieved
- Check that documents exist in `knowledge_base/medical_docs/`
- Verify documents are valid UTF-8 encoded text
- Try restarting the ML service to re-index

### Chat History Not Loading
- Ensure user is authenticated
- Check MongoDB connection
- Verify backend RAG routes are registered

## Security Considerations

- All RAG endpoints require authentication (JWT)
- Patient medical history is tied to user account
- Chat sessions are isolated per user
- Medical documents should not contain PII
