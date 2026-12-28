import { env, mlServiceHeaders } from '../config/env.js';

/** Delete the searchable text of one report, or of all of a patient's reports. Throws when it did not work. */
export async function deleteReportText(userId: string, documentId?: string): Promise<void> {
  const response = await fetch(`${env.mlServiceUrl}/delete-document`, {
    method: 'POST',
    headers: mlServiceHeaders(),
    body: JSON.stringify({ userId, documentId }),
    signal: AbortSignal.timeout(45_000), // the service may need a moment to wake up
  });
  if (!response.ok) throw new Error(`ML service ${response.status}: ${await response.text()}`);
}
