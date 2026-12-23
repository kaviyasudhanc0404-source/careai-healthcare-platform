# CareAI - ML Service

FastAPI service (port 5000) for skin-condition prediction and the RAG medical assistant. No TensorFlow or PyTorch: both models run with ONNX Runtime, and the service uses about 280 MB of memory.

| File | Purpose |
|---|---|
| `main.py` | FastAPI app: routes, internal-key check, error format |
| `skin_model.py` | Skin-condition model: image checks, prediction, confidence |
| `skin_conditions.py` | Description, severity and advice for each of the 23 conditions |
| `rag_service.py` | RAG pipeline: fastembed embeddings, MongoDB Atlas Vector Search, Groq LLM |
| `models/skin_disease_model.onnx` | EfficientNet-B0 trained on DermNet (23 classes) |
| `models/skin_classes.json` | Class names in the model's output order |
| `models/embeddings/` | all-MiniLM-L6-v2 (ONNX), shipped with the app so cold starts need no download |
| `knowledge_base/medical_docs/` | `.txt` / `.pdf` documents indexed when the knowledge collection is empty |
| `training/skin_model_training.ipynb` | Kaggle notebook that trains the skin model and exports the ONNX file (not deployed) |
| `scripts/` | One-time maintenance scripts (not deployed) |

## Run locally

```bash
python -m venv venv
.\venv\Scripts\activate          # Linux/macOS: source venv/bin/activate
pip install -r requirements.txt
cp .env.example .env              # fill in the values
fastapi dev main.py --port 5000   # API docs: http://localhost:5000/docs
```

Without the model files `/api/predict` returns 503; without `GROQ_API_KEY` the RAG routes return 503.

## Deploy (FastAPI Cloud)

```bash
fastapi login
fastapi deploy
```

Set the variables from `.env.example` in the FastAPI Cloud dashboard (mark keys and passwords as **Secret**). Set `CORS_ORIGINS` to your Vercel URL. `.fastapicloudignore` keeps `venv/`, `.env`, `scripts/` and `training/` out of the upload and makes sure the `.onnx` model files are included (the root `.gitignore` excludes them).

## Skin model

- **Accuracy** (DermNet test set, duplicates removed): top-1 60%, top-3 79%. The app shows the top answer plus two alternatives.
- **Not-skin check:** the model labels any picture as one of its 23 classes, so photos with too little skin colour are rejected first (400 with a message).
- **Low confidence:** below 40% confidence the response has `low_confidence: true` and a `note` asking for a clearer photo.
- **Retraining:** run `training/skin_model_training.ipynb` on Kaggle, then copy `skin_disease_model.onnx` and `classes.json` (as `skin_classes.json`) into `models/`. Every class name needs an entry in `skin_conditions.py`; the service checks this at startup.

## Embeddings

`all-MiniLM-L6-v2` through fastembed gives the same vectors as the earlier sentence-transformers version, so stored chunks stay valid. Changing `EMBEDDING_MODEL` means re-embedding every stored chunk.

`scripts/migrate_chroma_to_mongo.py` was a one-time migration and needs `chromadb`, which is no longer installed.
