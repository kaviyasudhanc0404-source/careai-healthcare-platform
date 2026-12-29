import { Router } from 'express';
import { HttpError } from '../lib/httpError.js';
import { cleanList, cleanText } from '../lib/input.js';
import { allowOnly } from '../lib/rateLimit.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { route } from '../middleware/errors.js';
import { singleFileUpload } from '../middleware/upload.js';
import { deleteDocument, documentLink, listDocuments, saveDocument } from '../services/patientDocuments.js';
import type { ExtractedMedicalData } from '../services/reportParser.js';

/** The Records page: documents of the patient who is signed in */
const router = Router();
router.use(requireAuth, requireRole('patient'));

// In memory only until it is in private storage
const documentFile = singleFileUpload({ maxMB: 10, types: ['image/jpeg', 'image/jpg', 'image/png', 'image/webp', 'application/pdf'] });

const DOCUMENT_TYPES = ['medical_report', 'prescription', 'lab_result', 'diagnosis', 'other'];

/** Arrives as a JSON string in multipart forms */
function readExtracted(input: unknown): ExtractedMedicalData {
  let data: any = input;
  if (typeof input === 'string') {
    try {
      data = JSON.parse(input);
    } catch {
      data = null;
    }
  }
  const list = (value: unknown) => cleanList(value, 200, 500);
  return {
    diagnoses: list(data?.diagnoses),
    medications: list(data?.medications),
    labResults: list(data?.labResults),
    allergies: list(data?.allergies),
    dates: list(data?.dates),
    rawText: cleanText(data?.rawText, 50_000),
  };
}

router.post('/upload', documentFile, route(async (req, res) => {
  const { file, body } = req;
  const fileName = cleanText(body.fileName, 200) || (file?.originalname ?? '').slice(0, 200);
  const extractedData = readExtracted(body.extractedData);
  if (!fileName || (!extractedData.rawText && !file)) throw new HttpError(400, 'Choose a document first');
  allowOnly(`document:${req.auth!.userId}`, 20, 10, 'Please wait a few minutes before the next document.');
  const documentType = DOCUMENT_TYPES.includes(body.documentType) ? body.documentType : 'other';
  res.json(await saveDocument(req.auth!.userId, { documentType, fileName, notes: cleanText(body.notes, 1000), extractedData, file }));
}));

router.get('/list', route(async (req, res) => {
  res.json({ documents: await listDocuments(req.auth!.userId) });
}));

router.get('/:documentId/file', route(async (req, res) => {
  res.json({ url: await documentLink(req.auth!.userId, req.params.documentId) });
}));

router.delete('/:documentId', route(async (req, res) => {
  await deleteDocument(req.auth!.userId, req.params.documentId);
  res.json({ message: 'Document deleted' });
}));

export default router;
