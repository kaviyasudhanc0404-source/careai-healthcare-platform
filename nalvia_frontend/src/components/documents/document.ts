import type { ExtractedMedicalData } from '@/services/ocrService';
import { ClipboardList, FileText, Microscope, Pill, Stethoscope, type IconType } from '@/components/icons';
import type { Tone } from '@/components/kit';

export interface MedicalDocument {
  _id: string;
  documentType: string;
  uploadDate: string;
  extractedData: ExtractedMedicalData;
  fileName: string;
  fileSize?: number;
  notes?: string;
  hasFile?: boolean;
}

export const DOCUMENT_KINDS: Record<string, { label: string; icon: IconType; tone: Tone }> = {
  medical_report: { label: 'Medical report', icon: FileText, tone: 'brand' },
  prescription: { label: 'Prescription', icon: Pill, tone: 'ai' },
  lab_result: { label: 'Lab result', icon: Microscope, tone: 'good' },
  diagnosis: { label: 'Diagnosis', icon: Stethoscope, tone: 'bad' },
  other: { label: 'Other', icon: ClipboardList, tone: 'plain' },
};
export const kindOf = (type: string) => DOCUMENT_KINDS[type] ?? DOCUMENT_KINDS.other;

export const fileSize = (bytes = 0) => (bytes < 1024 * 1024 ? `${Math.max(1, Math.round(bytes / 1024))} KB` : `${(bytes / 1024 / 1024).toFixed(1)} MB`);

/** Lab results are plain text, or { test, result, referenceRange } when the assistant sorted them */
const labText = (value: unknown) => {
  if (!value || typeof value !== 'object') return String(value ?? '');
  const { test, result, referenceRange } = value as Record<string, string>;
  return `${test}: ${result}${referenceRange ? ` (normal ${referenceRange})` : ''}`;
};

/** What was read from a document, grouped and ready to show */
export const findingsOf = (data?: Partial<ExtractedMedicalData>) => [
  { label: 'Diagnoses', items: data?.diagnoses ?? [] },
  { label: 'Medicines', items: data?.medications ?? [] },
  { label: 'Results', items: (data?.labResults ?? []).map(labText) },
  { label: 'Allergies', items: data?.allergies ?? [], warn: true },
].filter(({ items }) => items.length > 0);
