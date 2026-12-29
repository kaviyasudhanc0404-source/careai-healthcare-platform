import type { RequestHandler, Router } from 'express';
import { isValidObjectId } from 'mongoose';
import { HttpError } from '../lib/httpError.js';

const MAX_DEPTH = 10;

/** Names such as "$ne" or "a.b" would turn a value into a database command */
function isSafe(value: unknown, depth = 0): boolean {
  if (!value || typeof value !== 'object') return true;
  if (depth > MAX_DEPTH) return false;
  return Object.entries(value).every(([key, inner]) => !key.startsWith('$') && !key.includes('.') && key !== '__proto__' && isSafe(inner, depth + 1));
}

/** Refuses database commands in everything a browser can send. `req.body` is always an object after this. */
export const safeInput: RequestHandler = (req, _res, next) => {
  req.body ??= {};
  next(isSafe(req.body) && isSafe(req.query) ? undefined : new HttpError(400, 'The request could not be read'));
};

/** Ids in the address that cannot exist are "not found" for every route of this router */
export const checkIds = (router: Router, ...names: string[]) =>
  names.forEach((name) => router.param(name, (_req, _res, next, id) => next(isValidObjectId(id) ? undefined : new HttpError(404, 'Not found'))));
