import { HttpError } from './httpError.js';

/** What the browser sends is never trusted: these turn it into a value of the right type and size. */

export const cleanText = (value: unknown, max: number) => (typeof value === 'string' ? value.trim().slice(0, max) : '');

/** For updates: a field that was not sent stays as it is */
export const optionalText = (value: unknown, max: number) => (value === undefined ? undefined : cleanText(value, max));

export const cleanList = (value: unknown, maxItems: number, maxLength: number) =>
  (Array.isArray(value) ? value : []).map((item) => cleanText(item, maxLength)).filter(Boolean).slice(0, maxItems);

const EMAIL_RE = /^[^\s@<>"(),;:\\]+@[^\s@<>"(),;:\\]+\.[^\s@<>"(),;:\\]+$/;
/** The address in lower case, or null when it is not one */
export function cleanEmail(value: unknown): string | null {
  const email = cleanText(value, 255).toLowerCase();
  return email.length <= 254 && EMAIL_RE.test(email) ? email : null;
}

/** A whole number in this range; anything else is refused with `message` */
export function wholeNumber(value: unknown, min: number, max: number, message: string): number {
  const number = typeof value === 'string' && value.trim() ? Number(value) : value;
  if (typeof number !== 'number' || !Number.isInteger(number) || number < min || number > max) throw new HttpError(400, message);
  return number;
}

/** A date of birth: undefined when it was not sent, null when it was emptied */
export function birthDate(value: unknown): Date | null | undefined {
  if (value === undefined) return undefined;
  if (value === null || value === '') return null;
  const date = new Date(typeof value === 'string' ? value : NaN);
  if (!(date <= new Date()) || date.getFullYear() < 1900) throw new HttpError(400, 'Please enter a valid date of birth');
  return date;
}

export function yesOrNo(value: unknown): boolean {
  if (typeof value !== 'boolean') throw new HttpError(400, 'Please send true or false');
  return value;
}

/** ?page and ?limit of a list */
export function pageOf(query: Record<string, unknown>) {
  const read = (value: unknown, fallback: number) => Math.max(1, Math.floor(Number(value)) || fallback);
  const page = read(query.page, 1);
  const limit = Math.min(100, read(query.limit, 20));
  return { page, limit, skip: (page - 1) * limit };
}

/** Leaves out what was not sent, so saving does not empty those fields */
export const onlySent = (fields: Record<string, unknown>) => Object.fromEntries(Object.entries(fields).filter(([, value]) => value !== undefined));
