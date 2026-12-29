import mongoose, { type QueryFilter } from 'mongoose';
import { buildFileKey, deleteFile, getSignedFileUrl, isB2Configured, uploadFile } from '../lib/b2Storage.js';
import { ChatProblem } from '../lib/chatProblem.js';
import { deleteReportText, storeReportText } from '../lib/vectorStore.js';
import { ChatSession } from '../models/ChatSession.js';
import { DoctorChatSession } from '../models/DoctorChatSession.js';
import { PatientMedicalHistory } from '../models/PatientMedicalHistory.js';
import type { ExtractedMedicalData } from './reportParser.js';

/**
 * The documents in a patient's Records. Each one lives in three places: the original file in Backblaze,
 * what was read from it in MongoDB, and its text as embeddings in the vector database.
 */

const find = async (userId: string, documentId: string) => {
  const history = mongoose.isValidObjectId(documentId)
    ? await PatientMedicalHistory.findOne({ userId, 'uploadedDocuments._id': documentId }, { 'uploadedDocuments.$': 1 }).lean()
    : null;
  const document = history?.uploadedDocuments?.[0];
  if (!document) throw new ChatProblem('This document no longer exists', 404);
  return document;
};

export async function listDocuments(userId: string) {
  const history = await PatientMedicalHistory.findOne({ userId }).lean();
  return (history?.uploadedDocuments ?? []).map(({ fileKey, ...document }) => ({ ...document, hasFile: Boolean(fileKey) }));
}

interface NewDocument {
  documentType: string;
  fileName: string;
  notes: string;
  extractedData: ExtractedMedicalData;
  file?: { buffer: Buffer; mimetype: string; size: number };
}

/** The text that is made searchable */
const searchable = ({ documentType, fileName, notes, extractedData: data }: NewDocument, uploadDate: Date) => `
Document Type: ${documentType}
Upload Date: ${uploadDate.toISOString()}
File Name: ${fileName}
${notes ? `Patient Notes: ${notes}\n` : ''}
Diagnoses: ${data.diagnoses.join(', ')}
Medications: ${data.medications.join(', ')}
Lab Results: ${data.labResults.join(', ')}
Allergies: ${data.allergies.join(', ')}

Full Text:
${data.rawText}
`.trim();

export async function saveDocument(userId: string, added: NewDocument) {
  const { file, ...details } = added;
  if (file && !isB2Configured()) throw new ChatProblem('Files cannot be stored right now. Please try again later.');
  const _id = new mongoose.Types.ObjectId();
  const documentId = _id.toString();
  const uploadDate = new Date();
  const fileKey = file && buildFileKey(userId, 'medical-reports', documentId, file.mimetype);

  if (file && fileKey) await uploadFile(fileKey, file.buffer, file.mimetype, added.fileName);
  try {
    const document = { _id, uploadDate, ...details, ...(file && { fileKey, fileSize: file.size, mimeType: file.mimetype }) };
    await PatientMedicalHistory.updateOne({ userId }, { $push: { uploadedDocuments: document } }, { upsert: true });
  } catch (error) {
    // Nobody could ever find or delete a file without its record
    if (fileKey) await deleteFile(fileKey).catch(() => undefined);
    throw error;
  }

  // Nalan also reads the record itself, so the document is saved even when search is not available
  await storeReportText({
    userId,
    documentId,
    documentType: added.documentType,
    text: searchable(added, uploadDate),
    metadata: { fileName: added.fileName, fileKey, uploadDate: uploadDate.toISOString(), extractedDiagnoses: added.extractedData.diagnoses, extractedMedications: added.extractedData.medications },
  }).catch((error) => console.error('Document is saved but not searchable:', error instanceof Error ? error.message : error));

  return { documentId, fileStored: Boolean(fileKey) };
}

/** Five-minute link to the original */
export async function documentLink(userId: string, documentId: string) {
  const { fileKey, fileName } = await find(userId, documentId);
  if (!fileKey) throw new ChatProblem('The original of this document was not stored', 404);
  return getSignedFileUrl(fileKey, fileName);
}

const REMOVED = 'This answer was deleted, because it used a document that has been deleted from Records.';

/** Answers that used this document say what is in it, in the patient's own chats and in those of their doctors */
function forgetAnswers(userId: string, fileName: string) {
  const change = {
    $set: { 'messages.$[answer].content': REMOVED },
    $unset: Object.fromEntries(['recordsUsed', 'conditions', 'urgency', 'followUps', 'doctorRecommendations'].map((field) => [`messages.$[answer].${field}`, 1])),
  };
  const options = { arrayFilters: [{ 'answer.recordsUsed': fileName }], timestamps: false };
  const used: QueryFilter<unknown> = { 'messages.recordsUsed': fileName };
  return Promise.all([
    ChatSession.updateMany({ userId, ...used }, change, options),
    DoctorChatSession.updateMany({ patientId: userId, ...used }, change, options),
  ]);
}

/**
 * Deletes a document and everything that came from it for good. The entry in Records goes last: when a step
 * before it fails, the patient still sees the document and can delete it again.
 */
export async function deleteDocument(userId: string, documentId: string) {
  const { fileKey, fileName } = await find(userId, documentId);
  try {
    await Promise.all([deleteReportText(userId, documentId), fileKey && deleteFile(fileKey), forgetAnswers(userId, fileName)]);
  } catch (error) {
    console.error('Document was not deleted completely:', error);
    throw new ChatProblem('The document is not deleted completely yet. Please try again in a minute.');
  }
  await PatientMedicalHistory.updateOne({ userId }, { $pull: { uploadedDocuments: { _id: documentId } } });
}
