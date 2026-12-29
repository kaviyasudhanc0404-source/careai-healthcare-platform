import type { ErrorRequestHandler, Request, RequestHandler, Response } from 'express';
import { HttpError } from '../lib/httpError.js';

/** Runs a route; whatever goes wrong is answered by `onError` */
export const route = (work: (req: Request, res: Response) => Promise<unknown>): RequestHandler => (req, res, next) => {
  work(req, res).catch(next);
};

export const notFound: RequestHandler = (_req, res) => {
  res.status(404).json({ message: 'Not found' });
};

/** The refusal to send, or null when the fault is ours */
function refusal(error: any): HttpError | null {
  if (error instanceof HttpError) return error;
  if (error?.type === 'entity.too.large') return new HttpError(413, 'That is too much to send at once');
  if (error?.code === 11000) return new HttpError(409, 'This is already in use');
  if (['CastError', 'ValidationError'].includes(error?.name)) return new HttpError(400, 'Some of the details are not valid');
  // Broken JSON, a broken address and the like
  if (error?.status >= 400 && error?.status < 500) return new HttpError(error.status, 'The request could not be read');
  return null;
}

/** The last word on every failed request: what went wrong inside is logged and never sent */
export const onError: ErrorRequestHandler = (error, req, res, next) => {
  if (res.destroyed) return; // the person pressed stop or left
  if (res.headersSent) return next(error);
  const known = refusal(error);
  if (known) return res.status(known.status).json({ message: known.message, ...(known.code && { code: known.code }) });
  console.error(`${req.method} ${req.baseUrl}${req.path} failed:`, error);
  res.status(500).json({ message: 'Something went wrong. Please try again.' });
};
