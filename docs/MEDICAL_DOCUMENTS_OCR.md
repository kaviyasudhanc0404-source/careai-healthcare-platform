# Records: a patient's medical documents

Patients add a photo or PDF of a report on the Records page (`/patient/medical-documents`). It is read, sorted and saved,
and Nalan uses it in every answer ([RAG.md](RAG.md)).

## Adding a document

1. The browser sends the file to `POST /api/rag/parse-medical-document`.
2. The ML service reads it (`nalvia_ml/file_reader.py`): PDFs with text directly, photos and scanned PDFs with a vision
   model.
3. The AI sorts the text into diagnoses, medicines, results and allergies (`services/reportParser.ts`). The patient
   compares this with the paper before saving.
4. `POST /api/medical-documents/upload` saves it (`services/patientDocuments.ts`):

| What | Where |
|---|---|
| The original file | Backblaze B2, private, `users/<userId>/medical-reports/` |
| What was read from it | MongoDB, `PatientMedicalHistory.uploadedDocuments` |
| Its text in pieces, as embeddings (all-MiniLM-L6-v2, 384 numbers each) | MongoDB Atlas Vector Search, `medical_chunks` |

When the server cannot read a photo, the browser does it with Tesseract (`services/ocrService.ts`). This does not work for
PDFs. JPG, PNG, WebP and PDF are accepted, up to 10 MB.

## Deleting a document

The bin on a card, or Delete in the opened document, removes for good:

- the original file with all its versions,
- its embeddings,
- what was read from it, with its diagnoses, medicines and allergies (they are always read from the documents, never
  copied),
- Nalan's answers that used it, in the patient's chats and in those of their doctors. A short note takes their place. The
  questions people typed themselves, and the names of the conversations, stay.

The entry in Records goes last. If one of the stores does not answer, the document stays visible and can be deleted again.

## Routes (backend, signed-in patient, own documents only)

| Route | Purpose |
|---|---|
| `POST /api/medical-documents/upload` | Save a document; multipart with `file`, `documentType`, `fileName`, `notes`, `extractedData` |
| `GET /api/medical-documents/list` | All documents |
| `GET /api/medical-documents/:id/file` | Five-minute link to the original |
| `DELETE /api/medical-documents/:id` | Delete it for good |

## Sample documents

`docs/samples/` holds two discharge summaries for trying this out: a first angioplasty in March 2025 and a second one in
September 2026. The hospital, the doctors and all results are invented. Add the older one first, so that the newer one
counts as the latest. Then ask Nalan "I have slight heart pain".
