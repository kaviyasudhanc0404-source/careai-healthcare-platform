import { HttpError } from '../lib/httpError.js';
import { SystemSettings, ISystemSettings } from '../models/SystemSettings.js';

/**
 * The single place the platform settings are read.
 * Cached briefly so every request does not hit the database; the admin update clears the cache.
 */
const CACHE_MS = 30_000;
let cached: { settings: ISystemSettings; at: number } | null = null;

export async function getSettings(): Promise<ISystemSettings> {
  if (cached && Date.now() - cached.at < CACHE_MS) return cached.settings;
  const settings = (await SystemSettings.findOne()) ?? (await SystemSettings.create({}));
  cached = { settings, at: Date.now() };
  return settings;
}

export function clearSettingsCache() {
  cached = null;
}

/** Settings anyone may read (contact page, signup form, feature switches) */
export async function getPublicSettings() {
  const s = await getSettings();
  return {
    supportEmail: s.supportEmail,
    supportPhone: s.supportPhone,
    allowUserRegistration: s.allowUserRegistration,
    allowDoctorRegistration: s.allowDoctorRegistration,
    enableAppointmentRating: s.enableAppointmentRating,
    enablePlatformReviews: s.enablePlatformReviews,
    passwordRules: {
      minLength: s.passwordMinLength,
      requireUppercase: s.passwordRequireUppercase,
      requireNumbers: s.passwordRequireNumbers,
      requireSymbols: s.passwordRequireSymbols,
    },
  };
}

/** Check a new password against the admin's rules. Returns it, or refuses it with what is missing. */
export async function newPasswordFrom(input: unknown): Promise<string> {
  const password = typeof input === 'string' ? input : '';
  // bcrypt reads no further, so the rest of a longer one would not count
  if (Buffer.byteLength(password) > 72) throw new HttpError(400, 'Password must be shorter than 72 characters');
  const s = await getSettings();
  const missing: string[] = [];
  if (password.length < s.passwordMinLength) missing.push(`at least ${s.passwordMinLength} characters`);
  if (s.passwordRequireUppercase && !/[A-Z]/.test(password)) missing.push('an uppercase letter');
  if (s.passwordRequireNumbers && !/\d/.test(password)) missing.push('a number');
  if (s.passwordRequireSymbols && !/[^A-Za-z0-9]/.test(password)) missing.push('a symbol');
  if (missing.length) throw new HttpError(400, `Password must contain ${missing.join(', ')}`);
  return password;
}
