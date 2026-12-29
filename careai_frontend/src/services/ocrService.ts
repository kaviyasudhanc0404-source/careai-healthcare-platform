import { createWorker } from 'tesseract.js';
import { ApiError, apiFetch } from '@/lib/api';

export interface ExtractedMedicalData {
  diagnoses: string[];
  medications: string[];
  labResults: string[];
  allergies: string[];
  dates: string[];
  rawText: string;
}

export interface OCRProgress {
  status: string;
  progress: number;
}

/**
 * Extract text from an image using Tesseract OCR
 */
export async function extractTextFromImage(
  imageFile: File,
  onProgress?: (progress: OCRProgress) => void
): Promise<string> {
  const worker = await createWorker('eng', 1, {
    logger: (m: OCRProgress) => {
      if (onProgress && m.status && m.progress !== undefined) {
        onProgress({
          status: m.status,
          progress: m.progress
        });
      }
    }
  });

  try {
    const { data: { text } } = await worker.recognize(imageFile);
    
    await worker.terminate();
    return text;
  } catch (error) {
    await worker.terminate();
    throw error;
  }
}

/**
 * Parse medical data from extracted text using regex patterns
 */
export function parseMedicalData(text: string): ExtractedMedicalData {
  const data: ExtractedMedicalData = {
    diagnoses: [],
    medications: [],
    labResults: [],
    allergies: [],
    dates: [],
    rawText: text
  };

  // Extract dates (various formats)
  const datePatterns = [
    /\b\d{1,2}[-/]\d{1,2}[-/]\d{2,4}\b/g,
    /\b\d{4}[-/]\d{1,2}[-/]\d{1,2}\b/g,
    /\b(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*\s+\d{1,2},?\s+\d{4}\b/gi
  ];
  
  datePatterns.forEach(pattern => {
    const matches = text.match(pattern);
    if (matches) {
      data.dates.push(...matches);
    }
  });

  // Extract diagnoses (common medical terms and patterns)
  const diagnosisKeywords = [
    /diagnosis[:\s]+([^\n.]+)/gi,
    /diagnosed with[:\s]+([^\n.]+)/gi,
    /condition[:\s]+([^\n.]+)/gi,
    /disease[:\s]+([^\n.]+)/gi,
    /disorder[:\s]+([^\n.]+)/gi,
    /syndrome[:\s]+([^\n.]+)/gi
  ];

  diagnosisKeywords.forEach(pattern => {
    const matches = [...text.matchAll(pattern)];
    matches.forEach(match => {
      if (match[1] && match[1].trim().length > 0) {
        data.diagnoses.push(match[1].trim());
      }
    });
  });

  // Extract medications
  const medicationKeywords = [
    /medication[s]?[:\s]+([^\n.]+)/gi,
    /prescription[s]?[:\s]+([^\n.]+)/gi,
    /drug[s]?[:\s]+([^\n.]+)/gi,
    /treatment[:\s]+([^\n.]+)/gi,
    /taking[:\s]+([^\n.]+)/gi
  ];

  medicationKeywords.forEach(pattern => {
    const matches = [...text.matchAll(pattern)];
    matches.forEach(match => {
      if (match[1] && match[1].trim().length > 0) {
        data.medications.push(match[1].trim());
      }
    });
  });

  // Extract allergies
  const allergyKeywords = [
    /allerg(?:y|ies)[:\s]+([^\n.]+)/gi,
    /allergic to[:\s]+([^\n.]+)/gi,
    /adverse reaction[s]?[:\s]+([^\n.]+)/gi
  ];

  allergyKeywords.forEach(pattern => {
    const matches = [...text.matchAll(pattern)];
    matches.forEach(match => {
      if (match[1] && match[1].trim().length > 0) {
        data.allergies.push(match[1].trim());
      }
    });
  });

  // Extract lab results (patterns with values and units)
  const labPatterns = [
    /(?:blood pressure|bp)[:\s]+(\d+\/\d+)/gi,
    /(?:heart rate|pulse)[:\s]+(\d+\s*bpm)/gi,
    /(?:temperature|temp)[:\s]+(\d+\.?\d*\s*[CF])/gi,
    /(?:glucose|sugar)[:\s]+(\d+\s*mg\/dl)/gi,
    /(?:hemoglobin|hb)[:\s]+(\d+\.?\d*\s*g\/dl)/gi,
    /(?:wbc|white blood cell)[:\s]+(\d+\.?\d*)/gi,
    /(?:rbc|red blood cell)[:\s]+(\d+\.?\d*)/gi
  ];

  labPatterns.forEach(pattern => {
    const matches = [...text.matchAll(pattern)];
    matches.forEach(match => {
      if (match[0]) {
        data.labResults.push(match[0].trim());
      }
    });
  });

  return data;
}

interface ServerReading {
  text: string;
  /** Null when the text could be read but not sorted */
  data: ExtractedMedicalData | null;
}

/** Reads a document on the server; when that is not possible, the browser reads it if it is a photo */
export async function analyzeDocument(file: File, onProgress?: (progress: OCRProgress) => void): Promise<ExtractedMedicalData> {
  try {
    const body = new FormData();
    body.append('file', file);
    const { text, data } = await apiFetch<ServerReading>('/api/rag/parse-medical-document', { method: 'POST', body });
    return data ?? parseMedicalData(text);
  } catch (error) {
    // 4xx: the file itself is the problem, and the message says what is wrong with it
    if (file.type === 'application/pdf' || (error instanceof ApiError && error.status < 500)) throw error;
    console.error('The server could not read the photo, reading it here:', error);
  }

  const text = await extractTextFromImage(file, onProgress);
  onProgress?.({ status: 'AI', progress: 0.9 });
  const sorted = await apiFetch<ServerReading>('/api/rag/parse-medical-document', { method: 'POST', body: JSON.stringify({ text }) }).catch(() => null);
  return sorted?.data ?? parseMedicalData(text);
}
