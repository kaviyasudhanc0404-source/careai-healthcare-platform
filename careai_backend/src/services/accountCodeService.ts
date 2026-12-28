import { AccountCode, CodePurpose } from '../models/AccountCode.js';
import { IUser } from '../models/User.js';
import { CODE_MAX_ATTEMPTS, codeExpiry, codeMatches, hashCode, maskEmail, newCode } from '../lib/codes.js';
import { tooMany, uncount } from '../lib/rateLimit.js';
import { sendDeletionCode, sendPasswordCode } from './emails.js';

const SEND = { password: sendPasswordCode, 'delete-account': sendDeletionCode };

/**
 * Email this user a new code, which replaces the last one. The answer is ready to be sent
 * by the route: the masked address, or why there is no code.
 */
export async function emailCode(user: IUser, purpose: CodePurpose): Promise<{ status: number; body: { email?: string; message?: string } }> {
  const hourly = `code:${purpose}:${user.id}`;
  const latest = `${hourly}:latest`;
  if (tooMany(latest, 1, 0.75)) return { status: 429, body: { message: 'We just sent a code. Please wait a minute before asking for another.' } };
  if (tooMany(hourly, 5, 60)) return { status: 429, body: { message: 'Too many codes were sent. Please try again in an hour.' } };

  const code = newCode();
  await AccountCode.findOneAndUpdate(
    { user: user._id, purpose },
    { codeHash: hashCode(code), attempts: 0, expiresAt: codeExpiry() },
    { upsert: true },
  );
  if ((await SEND[purpose](user, code)).sent) return { status: 200, body: { email: maskEmail(user.email) } };

  // Nothing arrived, so the next try does not have to wait
  [latest, hourly].forEach(uncount);
  await removeCodes(user, purpose);
  return { status: 502, body: { message: 'The email could not be sent. Please try again in a few minutes.' } };
}

/** Is this the user's current code? Every try is counted first, so parallel guesses cannot slip past the limit. */
export async function isCodeRight(user: IUser, purpose: CodePurpose, code: unknown): Promise<boolean> {
  const saved = await AccountCode.findOneAndUpdate(
    { user: user._id, purpose, expiresAt: { $gt: new Date() }, attempts: { $lt: CODE_MAX_ATTEMPTS } },
    { $inc: { attempts: 1 } },
  );
  if (!saved || !codeMatches(String(code ?? '').trim(), saved.codeHash)) return false;
  await AccountCode.updateOne({ _id: saved._id }, { attempts: 0 });
  return true;
}

export const removeCodes = (user: IUser, purpose?: CodePurpose) =>
  AccountCode.deleteMany({ user: user._id, ...(purpose && { purpose }) });
