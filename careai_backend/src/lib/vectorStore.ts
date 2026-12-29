import { env, mlServiceHeaders } from '../config/env.js';

/** The searchable text of patients' documents: the ML service turns it into embeddings in the vector database */
async function callStore(path: string, body: object): Promise<void> {
  const response = await fetch(`${env.mlServiceUrl}${path}`, {
    method: 'POST',
    headers: mlServiceHeaders(),
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(45_000), // the service may need a moment to wake up
  });
  if (!response.ok) throw new Error(`ML service ${response.status}: ${await response.text()}`);
}

export interface ReportText {
  userId: string;
  documentId: string;
  documentType: string;
  text: string;
  metadata: Record<string, unknown>;
}

/** Makes one report searchable. Throws when it did not work. */
export const storeReportText = (report: ReportText) => callStore('/store-document', report);

/** Delete the searchable text of one report, or of all of a patient's reports. Throws when it did not work. */
export const deleteReportText = (userId: string, documentId?: string) => callStore('/delete-document', { userId, documentId });
