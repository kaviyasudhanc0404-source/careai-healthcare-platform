import { AccountCode, type CodePurpose, type IAccountCode } from '../models/AccountCode.js';
import type { IUser } from '../models/User.js';
import { CODE_MAX_ATTEMPTS, codeExpiry, codeMatches, hashCode, maskEmail, newCode } from '../lib/codes.js';
import { HttpError } from '../lib/httpError.js';
import { allowOnly, uncount } from '../lib/rateLimit.js';
import { sendDeletionCode, sendEmailCode, sendPasswordCode } from './emails.js';

const SEND = { password: sendPasswordCode, 'delete-account': sendDeletionCode, email: sendEmailCode };

/** At most one code a minute and five an hour. Returns how to take this one back when it did not arrive. */
export function countCode(about: string) {
  const hourly = `code:${about}`;
  const latest = `${hourly}:latest`;
  allowOnly(latest, 1, 0.75, 'We just sent a code. Please wait a minute before asking for another.');
  allowOnly(hourly, 5, 60, 'Too many codes were sent. Please try again in an hour.');
  return () => [latest, hourly].forEach(uncount);
}

/** Email this user a new code, which replaces the last one. Returns the masked address. `newEmail` is for purpose 'email'. */
export async function emailCode(user: IUser, purpose: CodePurpose, newEmail?: string): Promise<string> {
  const takeBack = countCode(`${purpose}:${user.id}`);
  const code = newCode();
  await AccountCode.findOneAndUpdate(
    { user: user._id, purpose },
    { codeHash: hashCode(code), attempts: 0, expiresAt: codeExpiry(), ...(newEmail && { email: newEmail }) },
    { upsert: true },
  );
  const email = newEmail ?? user.email;
  if ((await SEND[purpose]({ name: user.name, email }, code)).sent) return maskEmail(email);

  // Nothing arrived, so the next try does not have to wait
  takeBack();
  await removeCodes(user, purpose);
  throw new HttpError(502, 'The email could not be sent. Please try again in a few minutes.');
}

/** The user's current code, when this is it. Every try is counted first, so parallel guesses cannot slip past the limit. */
export async function requireCode(user: IUser | null, purpose: CodePurpose, code: unknown): Promise<IAccountCode> {
  const saved = user && (await AccountCode.findOneAndUpdate(
    { user: user._id, purpose, expiresAt: { $gt: new Date() }, attempts: { $lt: CODE_MAX_ATTEMPTS } },
    { $inc: { attempts: 1 } },
  ));
  if (!saved || !codeMatches(String(code ?? '').trim(), saved.codeHash)) {
    throw new HttpError(400, 'That code is wrong or has expired. Check it, or ask for a new one.');
  }
  await AccountCode.updateOne({ _id: saved._id }, { attempts: 0 });
  return saved;
}

export const removeCodes = (user: IUser, purpose?: CodePurpose) =>
  AccountCode.deleteMany({ user: user._id, ...(purpose && { purpose }) });
