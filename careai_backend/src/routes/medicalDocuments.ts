import express, { Request, Response, NextFunction } from 'express';
import mongoose from 'mongoose';
import multer from 'multer';
import { requireAuth, AuthPayload } from '../middleware/auth.js';
import { PatientMedicalHistory } from '../models/PatientMedicalHistory.js';
import { env, mlServiceHeaders } from '../config/env.js';
import {
  buildReportKey,
  deleteFile,
  getSignedFileUrl,
  isB2Configured,
  uploadFile,
} from '../lib/b2Storage.js';

const router = express.Router();

interface AuthRequest extends Request {
  user?: AuthPayload;
}

interface ExtractedMedicalData {
  diagnoses: string[];
  medications: string[];
  labResults: string[];
  allergies: string[];
  dates: string[];
  rawText: string;
}

const MAX_FILE_SIZE = 10 * 1024 * 1024; // 10 MB
const ALLOWED_TYPES = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp', 'application/pdf'];

// Keep the file in memory only long enough to send it to Backblaze
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_FILE_SIZE, files: 1 },
  fileFilter: (_req, file, cb) => {
    if (ALLOWED_TYPES.includes(file.mimetype)) return cb(null, true);
    cb(new Error('Only JPG, PNG, WebP or PDF files are allowed'));
  },
});

/** Runs multer and turns its errors into clean 400 responses */
function handleFileUpload(req: Request, res: Response, next: NextFunction) {
  upload.single('file')(req, res, (err: any) => {
    if (!err) return next();
    const message = err?.code === 'LIMIT_FILE_SIZE' ? 'File is larger than 10 MB' : err.message;
    return res.status(400).json({ message });
  });
}

/** extractedData arrives as a JSON string in multipart forms */
function normalizeExtractedData(input: any): ExtractedMedicalData {
  let data = input;
  if (typeof data === 'string') {
    try {
      data = JSON.parse(data);
    } catch {
      data = {};
    }
  }
  const list = (v: any) => (Array.isArray(v) ? v.filter((x) => typeof x === 'string') : []);
  return {
    diagnoses: list(data?.diagnoses),
    medications: list(data?.medications),
    labResults: list(data?.labResults),
    allergies: list(data?.allergies),
    dates: list(data?.dates),
    rawText: typeof data?.rawText === 'string' ? data.rawText : '',
  };
}

/** Same text layout that is embedded into the vector database */
export function buildDocumentText(doc: {
  documentType?: string;
  uploadDate?: Date | string;
  fileName?: string;
  notes?: string;
  extractedData: ExtractedMedicalData;
}): string {
  const d = doc.extractedData;
  return `
Document Type: ${doc.documentType || 'other'}
Upload Date: ${new Date(doc.uploadDate || Date.now()).toISOString()}
File Name: ${doc.fileName || 'document'}
${doc.notes ? `Patient Notes: ${doc.notes}\n` : ''}
Diagnoses: ${d.diagnoses.join(', ')}
Medications: ${d.medications.join(', ')}
Lab Results: ${d.labResults.join(', ')}
Allergies: ${d.allergies.join(', ')}

Full Text:
${d.rawText}
  `.trim();
}

/**
 * Upload a medical document:
 *   1. original file -> Backblaze B2 (private bucket)
 *   2. extracted data -> MongoDB (PatientMedicalHistory)
 *   3. text -> ML service -> MongoDB Atlas Vector Search (for personal AI answers)
 */
router.post('/upload', requireAuth, handleFileUpload, async (req: AuthRequest, res: Response) => {
  const userId = req.auth!.userId;
  let uploadedKey: string | null = null;

  try {
    const { documentType = 'other', notes = '' } = req.body;
    const file = req.file;
    const fileName: string = req.body.fileName || file?.originalname || '';
    const extractedData = normalizeExtractedData(req.body.extractedData);

    if (!fileName || (!extractedData.rawText && !file)) {
      return res.status(400).json({ message: 'Missing required fields' });
    }

    // Create the sub-document id first so the file key can use it
    const documentId = new mongoose.Types.ObjectId();
    const uploadDate = new Date();

    // 1. Store the original file in Backblaze B2
    let fileKey: string | undefined;
    if (file) {
      if (!isB2Configured()) {
        return res.status(503).json({ message: 'File storage is not configured' });
      }
      fileKey = buildReportKey(userId, documentId.toString(), file.mimetype);
      await uploadFile(fileKey, file.buffer, file.mimetype, fileName);
      uploadedKey = fileKey;
    }

    // 2. Save in MongoDB
    let medicalHistory = await PatientMedicalHistory.findOne({ userId });
    if (!medicalHistory) {
      medicalHistory = new PatientMedicalHistory({
        userId,
        allergies: [],
        chronicConditions: [],
        currentMedications: [],
        pastDiagnoses: [],
        pastSurgeries: [],
        recentSymptoms: [],
        recentVisits: [],
      });
    }

    if (!medicalHistory.uploadedDocuments) {
      medicalHistory.uploadedDocuments = [];
    }
    medicalHistory.uploadedDocuments.push({
      _id: documentId,
      documentType,
      uploadDate,
      extractedData,
      fileName,
      fileKey,
      fileSize: file?.size,
      mimeType: file?.mimetype,
      notes,
    });

    // Merge extracted data with existing fields
    if (extractedData.diagnoses.length > 0) {
      const existingDiagnoses = new Set(medicalHistory.chronicConditions || []);
      extractedData.diagnoses.forEach((diagnosis: string) => {
        if (diagnosis.trim().length > 3) existingDiagnoses.add(diagnosis.trim());
      });
      medicalHistory.chronicConditions = Array.from(existingDiagnoses);
    }

    if (extractedData.medications.length > 0) {
      const existingMeds = new Set(medicalHistory.currentMedications || []);
      extractedData.medications.forEach((med: string) => {
        if (med.trim().length > 2) existingMeds.add(med.trim());
      });
      medicalHistory.currentMedications = Array.from(existingMeds);
    }

    if (extractedData.allergies.length > 0) {
      const existingAllergies = new Set(medicalHistory.allergies || []);
      extractedData.allergies.forEach((allergy: string) => {
        if (allergy.trim().length > 2) existingAllergies.add(allergy.trim());
      });
      medicalHistory.allergies = Array.from(existingAllergies);
    }

    await medicalHistory.save();
    uploadedKey = null; // saved - keep the file

    // 3. Store in the vector database for RAG retrieval (does not fail the upload)
    try {
      const mlResponse = await fetch(`${env.mlServiceUrl}/store-document`, {
        method: 'POST',
        headers: mlServiceHeaders(),
        body: JSON.stringify({
          userId,
          documentId: documentId.toString(),
          documentType,
          text: buildDocumentText({ documentType, uploadDate, fileName, notes, extractedData }),
          metadata: {
            fileName,
            fileKey,
            uploadDate: uploadDate.toISOString(),
            extractedDiagnoses: extractedData.diagnoses,
            extractedMedications: extractedData.medications,
          },
        }),
      });

      if (!mlResponse.ok) {
        console.error('❌ Failed to store in vector DB:', await mlResponse.text());
      } else {
        console.log('✅ Document stored in vector DB for user:', userId);
      }
    } catch (vectorError) {
      console.error('❌ Failed to store in vector DB:', vectorError);
    }

    res.json({
      success: true,
      message: 'Document uploaded and analyzed successfully',
      documentId,
      fileStored: Boolean(fileKey),
    });
  } catch (error: any) {
    // Don't leave an orphan file in B2 if the database save failed
    if (uploadedKey) {
      await deleteFile(uploadedKey).catch(() => undefined);
    }
    console.error('Error uploading document:', error);
    res.status(500).json({
      message: 'Failed to upload document',
      error: error.message,
      details: process.env.NODE_ENV === 'development' ? error.stack : undefined,
    });
  }
});

/**
 * Get list of uploaded documents
 */
router.get('/list', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const userId = req.auth!.userId;

    const medicalHistory = await PatientMedicalHistory.findOne({ userId });

    if (!medicalHistory || !medicalHistory.uploadedDocuments) {
      return res.json({ documents: [] });
    }

    res.json({
      documents: medicalHistory.uploadedDocuments.map((doc: any) => ({
        _id: doc._id,
        documentType: doc.documentType,
        uploadDate: doc.uploadDate,
        fileName: doc.fileName,
        fileSize: doc.fileSize,
        mimeType: doc.mimeType,
        notes: doc.notes,
        hasFile: Boolean(doc.fileKey),
        extractedData: doc.extractedData,
      })),
    });
  } catch (error: any) {
    console.error('Error fetching documents:', error);
    res.status(500).json({
      message: 'Failed to fetch documents',
      error: error.message,
      details: process.env.NODE_ENV === 'development' ? error.stack : undefined,
    });
  }
});

/**
 * Get a short-lived (5 min) link to view the original file.
 * Only the owner of the document can get it.
 */
router.get('/:documentId/file', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const userId = req.auth!.userId;
    const { documentId } = req.params;

    const medicalHistory = await PatientMedicalHistory.findOne({ userId });
    const doc: any = medicalHistory?.uploadedDocuments?.find(
      (d: any) => d._id.toString() === documentId,
    );

    if (!doc) return res.status(404).json({ message: 'Document not found' });
    if (!doc.fileKey) {
      return res.status(404).json({ message: 'Original file was not stored for this document' });
    }

    const expiresIn = 300;
    const url = await getSignedFileUrl(doc.fileKey, doc.fileName || 'document', expiresIn);
    res.json({ url, expiresIn, mimeType: doc.mimeType, fileName: doc.fileName });
  } catch (error: any) {
    console.error('Error creating file link:', error);
    res.status(500).json({ message: 'Failed to get file', error: error.message });
  }
});

/**
 * Delete a document (MongoDB + Backblaze file + vector chunks)
 */
router.delete('/:documentId', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const userId = req.auth!.userId;
    const { documentId } = req.params;

    const medicalHistory = await PatientMedicalHistory.findOne({ userId });

    const doc: any = medicalHistory?.uploadedDocuments?.find(
      (d: any) => d._id.toString() === documentId,
    );
    if (!medicalHistory || !doc) {
      return res.status(404).json({ message: 'Document not found' });
    }

    medicalHistory.uploadedDocuments = medicalHistory.uploadedDocuments!.filter(
      (d: any) => d._id.toString() !== documentId,
    );
    await medicalHistory.save();

    // Delete the original file from Backblaze
    if (doc.fileKey) {
      try {
        await deleteFile(doc.fileKey);
      } catch (b2Error) {
        console.error('Failed to delete file from Backblaze:', b2Error);
      }
    }

    // Delete from the vector database
    try {
      const mlResponse = await fetch(`${env.mlServiceUrl}/delete-document`, {
        method: 'POST',
        headers: mlServiceHeaders(),
        body: JSON.stringify({ userId, documentId }),
      });

      if (!mlResponse.ok) {
        console.error('Failed to delete from vector DB:', await mlResponse.text());
      }
    } catch (vectorError) {
      console.error('Failed to delete from vector DB:', vectorError);
    }

    res.json({ success: true, message: 'Document deleted successfully' });
  } catch (error: any) {
    console.error('Error deleting document:', error);
    res.status(500).json({
      message: 'Failed to delete document',
      error: error.message,
      details: process.env.NODE_ENV === 'development' ? error.stack : undefined,
    });
  }
});

export default router;
