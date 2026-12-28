import crypto from 'crypto';
import { env } from '../config/env.js';

/** 6-digit codes sent by email. Only a keyed hash of a code is ever stored. */
export const CODE_MINUTES = 10;
export const CODE_MAX_ATTEMPTS = 5;

export const newCode = () => crypto.randomInt(100_000, 1_000_000).toString();
export const codeExpiry = () => new Date(Date.now() + CODE_MINUTES * 60_000);
export const hashCode = (code: string) => crypto.createHmac('sha256', env.jwtSecret).update(code).digest('hex');

export const codeMatches = (code: string, hash: string) =>
  /^\d{6}$/.test(code) && crypto.timingSafeEqual(Buffer.from(hashCode(code), 'hex'), Buffer.from(hash, 'hex'));

/** "priya@gmail.com" -> "pr***@gmail.com" */
export const maskEmail = (email: string) => email.replace(/^(.{1,2}).*(@.*)$/, '$1***$2');
