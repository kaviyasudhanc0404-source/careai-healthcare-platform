import type { Request } from 'express';
import { env } from '../config/env.js';
import { HttpError } from './httpError.js';

/**
 * The visitor's address, which the limits below count by. Render stands behind Cloudflare, which writes this header
 * itself and refuses requests that bring their own. Behind a wrong number of proxies all visitors would share one limit.
 */
export const visitorIp = (req: Request) => (env.onRender && req.get('cf-connecting-ip')) || req.ip;

const windows = new Map<string, { count: number; until: number }>();

/**
 * Simple flood protection, kept in memory. Counts this call for `key` and returns true
 * once there have been more than `limit` calls within `minutes`.
 */
export function tooMany(key: string, limit: number, minutes: number): boolean {
  const now = Date.now();
  let window = windows.get(key);
  if (!window || window.until <= now) windows.set(key, (window = { count: 0, until: now + minutes * 60_000 }));
  if (window.count >= limit) return true;
  window.count++;
  return false;
}

/** The same, answered with 429 */
export function allowOnly(key: string, limit: number, minutes: number, message = 'Too many tries. Please wait a few minutes and try again.') {
  if (tooMany(key, limit, minutes)) throw new HttpError(429, message);
}

/** Take back the last call counted for `key`, when it came to nothing */
export function uncount(key: string) {
  const window = windows.get(key);
  if (window?.count) window.count--;
}

// Forget finished entries, so the map does not grow for ever
setInterval(() => {
  const now = Date.now();
  for (const [key, { until }] of windows) if (until <= now) windows.delete(key);
}, 10 * 60_000).unref();
