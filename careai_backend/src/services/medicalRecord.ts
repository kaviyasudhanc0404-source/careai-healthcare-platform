import { env, mlServiceHeaders } from '../config/env.js';
import { PatientMedicalHistory } from '../models/PatientMedicalHistory.js';
import type { IUser } from '../models/User.js';

/** One patient's medical record as text for Nalan, the same for the patient and for the doctor who treats them */

// ---------- Writing text for the model ----------

/** Shortens text at a word, and says that it did */
export const clip = (text: string, max: number) => {
  const clean = text.replace(/[ \t]+/g, ' ').replace(/\n{3,}/g, '\n\n').trim();
  return clean.length <= max ? clean : `${clean.slice(0, max).replace(/\s+\S*$/, '')} [...]`;
};

export const day = (date?: Date | string) => (date ? new Date(date).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: env.appTimezone }) : 'unknown date');

/** The values that exist, each once */
const known = (...values: unknown[]) => [...new Set(values.flat().map((value) => String(value ?? '').trim()).filter(Boolean))];

/** "Label: a, b" for the values that exist */
export const line = (label: string, ...values: unknown[]) => {
  const found = known(...values);
  return found.length ? `${label}: ${found.join(', ')}` : '';
};

export const lines = (...parts: (string | false | undefined)[]) => parts.filter(Boolean).join('\n');
export const section = (title: string, body: string) => `## ${title}\n${body || 'Nothing on record.'}`;

// ---------- The record ----------

const loadHistory = (patientId: string) => PatientMedicalHistory.findOne({ userId: patientId }).lean().exec();
type History = Awaited<ReturnType<typeof loadHistory>>;
type RecordDocument = NonNullable<NonNullable<History>['uploadedDocuments']>[number];

const newestFirst = (history: History) => [...(history?.uploadedDocuments ?? [])].sort((a, b) => +new Date(b.uploadDate) - +new Date(a.uploadDate));

const ageOf = (born: Date) => {
  const now = new Date();
  const hadBirthday = now.getMonth() > born.getMonth() || (now.getMonth() === born.getMonth() && now.getDate() >= born.getDate());
  return now.getFullYear() - born.getFullYear() - (hadBirthday ? 0 : 1);
};

/** What the account and the medical history say about the person, put together */
function factsOf(patient: IUser, history: History) {
  const born = patient.dateOfBirth ?? history?.dateOfBirth;
  return {
    age: born ? ageOf(new Date(born)) : undefined,
    gender: patient.gender || history?.gender,
    bloodGroup: patient.bloodType || history?.bloodGroup,
    allergies: known(patient.allergies?.split(/[,;\n]/), history?.allergies),
    conditions: known(history?.chronicConditions),
    medicines: known(history?.currentMedications),
  };
}

function profile(patient: IUser, history: History) {
  const facts = factsOf(patient, history);
  return lines(
    line('Name', patient.name),
    line('Age', facts.age),
    line('Gender', facts.gender),
    line('Blood group', facts.bloodGroup),
    line('Height in cm', history?.height),
    line('Weight in kg', history?.weight),
    line('ALLERGIES', facts.allergies),
    line('Conditions', facts.conditions),
    line('Medicines', facts.medicines),
    line('Past diagnoses', history?.pastDiagnoses),
    line('Past surgeries', history?.pastSurgeries),
    line('Family history', history?.familyHistory),
    line('Smoking', history?.smokingStatus),
    line('Alcohol', history?.alcoholConsumption),
    line('Exercise', history?.exerciseFrequency),
  );
}

/** The newest documents are given in full, so "the latest report" never depends on a lucky search */
const IN_FULL = 2;
const LISTED = 8;

function documents(found: RecordDocument[], budget: number) {
  const full = Math.min(IN_FULL, found.length);
  const listed = found.slice(0, LISTED).map((file, i) => {
    const data = file.extractedData;
    const head = lines(
      `### ${i === 0 ? 'LATEST: ' : ''}${file.fileName} (${file.documentType.replace(/_/g, ' ')}, added ${day(file.uploadDate)})`,
      line('Patient note', file.notes),
      line('Diagnoses', data?.diagnoses),
      line('Medicines', data?.medications),
      line('Results', data?.labResults),
      line('Allergies', data?.allergies),
    );
    const text = data?.rawText;
    return clip(i < full && text ? `${head}\nText of the document:\n${text}` : head, i < full ? Math.floor((budget * 0.8) / full) : 300);
  });
  const older = found.slice(LISTED);
  return [...listed, older.length && clip(`${older.length} more documents, not shown here: ${older.map(({ fileName, uploadDate }) => `${fileName} (${day(uploadDate)})`).join(', ')}`, 300)].filter(Boolean).join('\n\n');
}

interface Passage { content: string; metadata: { fileName?: string; source?: string } }
interface Found { knowledge: Passage[]; reports: Passage[] }
const NOTHING_FOUND: Found = { knowledge: [], reports: [] };

/** Passages about this question. The chat works without them when the search service is asleep. */
async function search(patientId: string, query: string, signal?: AbortSignal): Promise<Found> {
  const limit = AbortSignal.timeout(8_000);
  try {
    const response = await fetch(`${env.mlServiceUrl}/api/rag/search`, {
      method: 'POST',
      headers: mlServiceHeaders(),
      body: JSON.stringify({ query: query.slice(0, 1000), userId: patientId }),
      signal: signal ? AbortSignal.any([signal, limit]) : limit,
    });
    if (!response.ok) throw new Error(`${response.status} ${await response.text()}`);
    return (await response.json()) as Found;
  } catch (error) {
    if (signal?.aborted) throw error;
    console.error('Medical library search failed:', error instanceof Error ? error.message : error);
    return NOTHING_FOUND;
  }
}

export interface MedicalRecord {
  profile: string;
  documents: string;
  /** What older documents say about this question */
  passages: string;
  /** What the medical library says about this question */
  library: string;
  /** File names of the documents, to check what an answer says it used */
  documentNames: string[];
}

/** `budget` is the number of characters the record may take, without the library, which is written for patients */
export async function medicalRecord(patient: IUser, { query, budget, library, signal }: { query: string; budget: number; library: boolean; signal?: AbortSignal }): Promise<MedicalRecord> {
  const loading = loadHistory(patient.id);
  // Without the library there is only something to find in documents that are not given in full
  const searching = library ? search(patient.id, query, signal) : loading.then((history) => (newestFirst(history).length > IN_FULL ? search(patient.id, query, signal) : NOTHING_FOUND));
  const [history, found] = await Promise.all([loading, searching]);
  const files = newestFirst(history);
  const inFull = new Set(files.slice(0, IN_FULL).map(({ fileName }) => fileName));
  const passages = found.reports.filter(({ metadata }) => !inFull.has(metadata.fileName ?? '')).map(({ content, metadata }) => `[${metadata.fileName ?? 'document'}] ${content}`);
  return {
    profile: clip(profile(patient, history), Math.floor(budget * 0.22)),
    documents: documents(files, Math.floor(budget * 0.63)),
    passages: clip(passages.join('\n'), Math.floor(budget * 0.15)),
    library: found.knowledge.map(({ content }) => content).join('\n---\n'),
    documentNames: files.map(({ fileName }) => fileName),
  };
}

/** The record for the screen: facts and what was read from each document. The files themselves stay with the patient. */
export async function recordOverview(patient: IUser) {
  const history = await loadHistory(patient.id);
  return {
    ...factsOf(patient, history),
    documents: newestFirst(history).map(({ _id, fileName, documentType, uploadDate, extractedData }) => {
      const { diagnoses = [], medications = [], labResults = [], allergies = [] } = extractedData ?? {};
      return { id: String(_id), fileName, documentType, uploadDate, extractedData: { diagnoses, medications, labResults, allergies } };
    }),
  };
}
