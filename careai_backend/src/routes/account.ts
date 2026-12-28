import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { requireAuth, signToken } from '../middleware/auth.js';
import { findByLogin, User } from '../models/User.js';
import { tooMany } from '../lib/rateLimit.js';
import { emailCode, isCodeRight } from '../services/accountCodeService.js';
import { deleteAccount, setPassword } from '../services/accountService.js';
import { sendAccountDeleted } from '../services/emails.js';
import { checkPasswordRules } from '../services/settingsService.js';

/**
 * Password and account deletion.
 *   POST   /api/account/password/forgot  { login }                  -> emails a code; 404 when no such account is registered
 *   POST   /api/account/password/code    { login, code }            -> is the code right?
 *   POST   /api/account/password/reset   { login, code, password }
 *   POST   /api/account/password/check   { password }               -> signed in: is this my current password?
 *   PUT    /api/account/password         { current, password }      -> signed in; answers with a fresh token
 *   POST   /api/account/deletion-code                               -> signed in: emails a code
 *   DELETE /api/account                  { code }                   -> signed in: deletes everything for good
 */
const router = Router();

const BAD_CODE = 'That code is wrong or has expired. Check it, or ask for a new one.';
const SLOW_DOWN = 'Too many tries. Please wait a few minutes and try again.';

router.post('/password/forgot', async (req, res) => {
  try {
    if (tooMany(`forgot:${req.ip}`, 10, 60)) return res.status(429).json({ message: SLOW_DOWN });
    const user = await findByLogin(req.body?.login);
    if (!user) return res.status(404).json({ message: 'This account is not registered. Check the spelling, or create an account.' });
    const { status, body } = await emailCode(user, 'password');
    res.status(status).json(body);
  } catch (error) {
    console.error('Forgot password failed:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

router.post('/password/code', async (req, res) => {
  try {
    if (tooMany(`code:${req.ip}`, 30, 15)) return res.status(429).json({ message: SLOW_DOWN });
    const user = await findByLogin(req.body?.login);
    if (!user || !(await isCodeRight(user, 'password', req.body?.code))) return res.status(400).json({ message: BAD_CODE });
    res.json({ message: 'The code is right' });
  } catch (error) {
    console.error('Checking a password code failed:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

router.post('/password/reset', async (req, res) => {
  try {
    if (tooMany(`code:${req.ip}`, 30, 15)) return res.status(429).json({ message: SLOW_DOWN });
    const password = String(req.body?.password ?? '');
    const problem = await checkPasswordRules(password);
    if (problem) return res.status(400).json({ message: problem });
    const user = await findByLogin(req.body?.login);
    if (!user || !(await isCodeRight(user, 'password', req.body?.code))) return res.status(400).json({ message: BAD_CODE });
    await setPassword(user, password);
    res.json({ message: 'Password changed. You can sign in with it now.' });
  } catch (error) {
    console.error('Password reset failed:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

/** The signed-in user when `password` is their current one; otherwise the answer is already sent */
async function withPassword(req: Parameters<typeof requireAuth>[0], res: Parameters<typeof requireAuth>[1], password: unknown) {
  if (tooMany(`password:${req.auth!.userId}`, 10, 15)) {
    res.status(429).json({ message: SLOW_DOWN });
    return null;
  }
  const user = await User.findById(req.auth!.userId);
  if (user && (await bcrypt.compare(String(password ?? ''), user.passwordHash))) return user;
  res.status(400).json({ message: 'That is not your current password' });
  return null;
}

router.post('/password/check', requireAuth, async (req, res) => {
  try {
    if (await withPassword(req, res, req.body?.password)) res.json({ message: 'The password is right' });
  } catch (error) {
    console.error('Checking the password failed:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

router.put('/password', requireAuth, async (req, res) => {
  try {
    const password = String(req.body?.password ?? '');
    const problem = await checkPasswordRules(password);
    if (problem) return res.status(400).json({ message: problem });
    const user = await withPassword(req, res, req.body?.current);
    if (!user) return;
    await setPassword(user, password);
    res.json({ message: 'Password changed', token: signToken(user) }); // this device stays signed in
  } catch (error) {
    console.error('Changing the password failed:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

const ADMIN_ONLY = 'Admin accounts are removed by the super admin';

router.post('/deletion-code', requireAuth, async (req, res) => {
  try {
    const user = req.account!;
    if (user.role === 'admin') return res.status(403).json({ message: ADMIN_ONLY });
    const { status, body } = await emailCode(user, 'delete-account');
    res.status(status).json(body);
  } catch (error) {
    console.error('Deletion code failed:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

router.delete('/', requireAuth, async (req, res) => {
  const user = req.account!;
  try {
    if (user.role === 'admin') return res.status(403).json({ message: ADMIN_ONLY });
    if (!(await isCodeRight(user, 'delete-account', req.body?.code))) return res.status(400).json({ message: BAD_CODE });
    await deleteAccount(user);
    void sendAccountDeleted(user);
    res.json({ message: 'Your account and its data were deleted' });
  } catch (error) {
    console.error(`Deleting account ${user.id} failed:`, error);
    res.status(502).json({ message: 'Your account could not be deleted completely. Please try again in a few minutes.' });
  }
});

export default router;
