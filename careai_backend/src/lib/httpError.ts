/** A refusal the person may read. The error handler sends it with this status. */
export class HttpError extends Error {
  constructor(public status: number, message: string, public code?: string) {
    super(message);
  }
}
