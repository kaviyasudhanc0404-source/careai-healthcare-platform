import { Router, type Request } from 'express';
import bcrypt from 'bcryptjs';
import { HttpError } from '../lib/httpError.js';
import { cleanEmail } from '../lib/input.js';
import { allowOnly, visitorIp } from '../lib/rateLimit.js';
import { requireAuth, signToken } from '../middleware/auth.js';
import { route } from '../middleware/errors.js';
import { findByLogin, User, type IUser } from '../models/User.js';
import { emailCode, removeCodes, requireCode } from '../services/accountCodeService.js';
import { deleteAccount, setPassword } from '../services/accountService.js';
import { sendAccountDeleted, sendEmailChanged } from '../services/emails.js';
import { newPasswordFrom } from '../services/settingsService.js';

/**
 * Password, email address and account deletion.
 *   POST   /api/account/password/forgot  { login }                  -> emails a code; 404 when no such account is registered
 *   POST   /api/account/password/code    { login, code }            -> is the code right?
 *   POST   /api/account/password/reset   { login, code, password }
 *   POST   /api/account/password/check   { password }               -> signed in: is this my current password?
 *   PUT    /api/account/password         { current, password }      -> signed in; answers with a fresh token
 *   POST   /api/account/email-code       { email, password }        -> signed in: emails a code to the new address
 *   PUT    /api/account/email            { code }                   -> signed in: the new address is mine, use it
 *   POST   /api/account/deletion-code                               -> signed in: emails a code
 *   DELETE /api/account                  { code }                   -> signed in: deletes everything for good
 */
const router = Router();

router.post('/password/forgot', route(async (req, res) => {
  allowOnly(`forgot:${visitorIp(req)}`, 10, 60);
  const user = await findByLogin(req.body.login);
  if (!user) throw new HttpError(404, 'This account is not registered. Check the spelling, or create an account.');
  res.json({ email: await emailCode(user, 'password') });
}));

/** The account whose emailed password code this is */
async function byPasswordCode(req: Request): Promise<IUser> {
  allowOnly(`code:${visitorIp(req)}`, 30, 15);
  const user = await findByLogin(req.body.login);
  await requireCode(user, 'password', req.body.code);
  return user!;
}

router.post('/password/code', route(async (req, res) => {
  await byPasswordCode(req);
  res.json({ message: 'The code is right' });
}));

router.post('/password/reset', route(async (req, res) => {
  const password = await newPasswordFrom(req.body.password);
  const user = await byPasswordCode(req);
  user.emailVerified = true; // the code went to this address
  await setPassword(user, password);
  res.json({ message: 'Password changed. You can sign in with it now.' });
}));

router.use(requireAuth);

/** The signed-in user, when `password` is their current one */
async function withPassword(req: Request, password: unknown): Promise<IUser> {
  allowOnly(`password:${req.auth!.userId}`, 10, 15);
  const user = await User.findById(req.auth!.userId).select('+passwordHash');
  if (!user || !(await bcrypt.compare(String(password ?? ''), user.passwordHash))) throw new HttpError(400, 'That is not your current password');
  return user;
}

router.post('/password/check', route(async (req, res) => {
  await withPassword(req, req.body.password);
  res.json({ message: 'The password is right' });
}));

router.put('/password', route(async (req, res) => {
  const password = await newPasswordFrom(req.body.password);
  const user = await withPassword(req, req.body.current);
  await setPassword(user, password);
  res.json({ message: 'Password changed', token: signToken(user) }); // this device stays signed in
}));

router.post('/email-code', route(async (req, res) => {
  const email = cleanEmail(req.body.email);
  if (!email) throw new HttpError(400, 'Please enter a valid email address');
  const user = await withPassword(req, req.body.password);
  if (email === user.email) throw new HttpError(400, 'This is already your email address');
  if (await User.exists({ email })) throw new HttpError(409, 'Another account already uses this email address');
  res.json({ email: await emailCode(user, 'email', email) });
}));

router.put('/email', route(async (req, res) => {
  const user = req.account!;
  const before = { name: user.name, email: user.email };
  const { email } = await requireCode(user, 'email', req.body.code);
  user.email = email!;
  user.emailVerified = true;
  await user.save();
  await removeCodes(user); // codes sent to the old address end here
  void sendEmailChanged(before, user.email);
  res.json({ email: user.email });
}));

/** The signed-in patient or doctor; admins cannot delete themselves */
function deletable(req: Request): IUser {
  if (req.auth!.role === 'admin') throw new HttpError(403, 'Admin accounts are removed by the super admin');
  return req.account!;
}

router.post('/deletion-code', route(async (req, res) => {
  res.json({ email: await emailCode(deletable(req), 'delete-account') });
}));

router.delete('/', route(async (req, res) => {
  const user = deletable(req);
  await requireCode(user, 'delete-account', req.body.code);
  try {
    await deleteAccount(user);
  } catch (error) {
    console.error(`Deleting account ${user.id} failed:`, error);
    throw new HttpError(502, 'Your account could not be deleted completely. Please try again in a few minutes.');
  }
  void sendAccountDeleted(user);
  res.json({ message: 'Your account and its data were deleted' });
}));

export default router;
