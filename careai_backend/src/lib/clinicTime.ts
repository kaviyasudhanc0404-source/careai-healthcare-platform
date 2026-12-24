import { env } from '../config/env.js';

/**
 * Appointment dates ('YYYY-MM-DD') and times ('HH:MM') are wall-clock times in the clinic's
 * time zone (APP_TIMEZONE, default Asia/Kolkata). Servers usually run in UTC, so never read
 * them with the server's local time: always go through these helpers.
 */

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const TIME_RE = /^([01]\d|2[0-3]):[0-5]\d$/;

const partsFormatter = new Intl.DateTimeFormat('en-US', {
  timeZone: env.appTimezone,
  hourCycle: 'h23',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
});

function zonedParts(at: Date) {
  const parts = Object.fromEntries(partsFormatter.formatToParts(at).map((p) => [p.type, p.value]));
  return {
    year: Number(parts.year),
    month: Number(parts.month),
    day: Number(parts.day),
    hour: Number(parts.hour),
    minute: Number(parts.minute),
    second: Number(parts.second),
  };
}

/** Minutes the clinic time zone is ahead of UTC at this instant */
function offsetMinutes(at: Date): number {
  const p = zonedParts(at);
  const asUtc = Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second);
  return Math.round((asUtc - Math.floor(at.getTime() / 1000) * 1000) / 60000);
}

export const isValidDate = (date: unknown): date is string => {
  if (typeof date !== 'string' || !DATE_RE.test(date)) return false;
  const [y, m, d] = date.split('-').map(Number);
  const utc = new Date(Date.UTC(y, m - 1, d));
  return utc.getUTCFullYear() === y && utc.getUTCMonth() === m - 1 && utc.getUTCDate() === d;
};

export const isValidTime = (time: unknown): time is string => typeof time === 'string' && TIME_RE.test(time);

/** 'HH:MM' -> minutes after midnight */
export const toMinutes = (time: string): number => {
  const [h, m] = time.split(':').map(Number);
  return h * 60 + m;
};

/** minutes after midnight -> 'HH:MM' */
export const fromMinutes = (minutes: number): string =>
  `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`;

/** The real instant of a clinic date + time */
export function clinicDateTime(date: string, time: string): Date {
  const [y, m, d] = date.split('-').map(Number);
  const [hh, mm] = time.split(':').map(Number);
  const wallClockAsUtc = Date.UTC(y, m - 1, d, hh, mm);
  let instant = wallClockAsUtc - offsetMinutes(new Date(wallClockAsUtc)) * 60000;
  // Second pass for daylight-saving edges (no effect in India)
  instant = wallClockAsUtc - offsetMinutes(new Date(instant)) * 60000;
  return new Date(instant);
}

/** Current clinic date ('YYYY-MM-DD') and minutes after midnight */
export function clinicNow(now: Date = new Date()): { date: string; minutes: number } {
  const p = zonedParts(now);
  const date = `${p.year}-${String(p.month).padStart(2, '0')}-${String(p.day).padStart(2, '0')}`;
  return { date, minutes: p.hour * 60 + p.minute };
}

export const clinicToday = (): string => clinicNow().date;

/** 'YYYY-MM-DD' plus n days */
export function addDays(date: string, days: number): string {
  const [y, m, d] = date.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d + days)).toISOString().slice(0, 10);
}

const DAY_NAMES = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'];

/** 'YYYY-MM-DD' -> 'monday', 'tuesday', ... (same in every time zone) */
export function dayName(date: string): string {
  const [y, m, d] = date.split('-').map(Number);
  return DAY_NAMES[new Date(Date.UTC(y, m - 1, d)).getUTCDay()];
}
