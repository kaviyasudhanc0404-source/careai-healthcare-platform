import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { googleAuth } from '../lib/firebaseAdmin.js';
import { HttpError } from '../lib/httpError.js';
import { birthDate, cleanEmail, cleanText, onlySent, optionalText, wholeNumber } from '../lib/input.js';
import { allowOnly, uncount, visitorIp } from '../lib/rateLimit.js';
import { refuseBlocked, requireAuth, signToken } from '../middleware/auth.js';
import { route } from '../middleware/errors.js';
import { Doctor } from '../models/Doctor.js';
import { User, findByLogin, type IUser } from '../models/User.js';
import { hashPassword } from '../services/accountService.js';
import { sendPasswordClosed } from '../services/emails.js';
import { notifyNewDoctorRegistration, notifyNewPatientRegistration, notifyPatientProfileCompletion } from '../services/notificationService.js';
import { getSettings, newPasswordFrom } from '../services/settingsService.js';
import { chosenUsername, usernameFrom } from '../services/usernames.js';

const router = Router();

/** Roles anyone can sign up as. Admins are created by the super admin only. */
type SignupRole = 'patient' | 'doctor';

/** The user object the frontend keeps after login */
const toSessionUser = (user: IUser) => ({
  id: user.id,
  name: user.name,
  email: user.email,
  username: user.username,
  role: user.role,
  superAdmin: user.superAdmin || false,
  avatar: user.avatar,
  phone: user.phone,
  createdAt: user.createdAt,
});

/** Everything the person sees on their own profile page */
const toProfile = (user: IUser) => ({
  ...toSessionUser(user),
  dateOfBirth: user.dateOfBirth,
  address: user.address,
  bloodType: user.bloodType,
  allergies: user.allergies,
  emergencyContact: user.emergencyContact,
  gender: user.gender,
});

const session = (user: IUser) => ({ token: signToken(user), user: toSessionUser(user) });

/** Is sign-up for this role switched on in Admin -> Settings? */
async function requireOpenSignup(role: SignupRole) {
  const settings = await getSettings();
  const open = role === 'doctor' ? settings.allowDoctorRegistration : settings.allowUserRegistration;
  if (!open) throw new HttpError(403, `${role === 'doctor' ? 'Doctor' : 'Patient'} registration is currently closed.`);
}

type NewAccount = Pick<IUser, 'name' | 'email' | 'username' | 'passwordHash' | 'emailVerified' | 'avatar'> & { role: SignupRole };

/** Create the account (+ doctor profile) and send the welcome / admin notifications */
async function createAccount(account: NewAccount, { specialization = 'General Medicine', ...practice }: { specialization?: string; experience?: number; fee?: number } = {}) {
  const user = await User.create(account);
  if (account.role === 'doctor') {
    await Doctor.create({ user: user._id, specialization, ...practice });
    void notifyNewDoctorRegistration(user.name, user.id, user.email);
  } else {
    void notifyNewPatientRegistration(user.name, user.id, user.email);
    void notifyPatientProfileCompletion(user.id, user.name);
  }
  return user;
}

router.post('/signup', route(async (req, res) => {
  allowOnly(`signup:${visitorIp(req)}`, 30, 60);
  const { role } = req.body;
  if (role !== 'patient' && role !== 'doctor') throw new HttpError(400, 'You can sign up as a patient or a doctor');
  await requireOpenSignup(role);

  const email = cleanEmail(req.body.email);
  if (!email) throw new HttpError(400, 'Please enter a valid email address');
  const password = await newPasswordFrom(req.body.password);
  const practice = role === 'doctor' ? {
    specialization: cleanText(req.body.specialization, 80) || undefined,
    experience: wholeNumber(req.body.experience ?? 0, 0, 70, 'Please enter your years of experience'),
    fee: wholeNumber(req.body.fee ?? 0, 0, 1_000_000, 'Please enter a valid fee'),
  } : {};
  const username = await chosenUsername(req.body.username);
  if (await User.exists({ email })) throw new HttpError(409, 'Email already registered');

  const user = await createAccount({
    name: cleanText(req.body.name, 100) || username,
    email,
    username,
    passwordHash: await hashPassword(password),
    emailVerified: false,
    role,
  }, practice);
  res.status(201).json(session(user));
}));

const NO_ACCOUNT = hashPassword();

router.post('/login', route(async (req, res) => {
  const { email: login, password, role } = req.body;
  // Only wrong tries count: for this account from here, for this account from anywhere, and for everything from here
  const name = cleanText(login, 255).toLowerCase();
  const tries: [string, number][] = [[`login:${visitorIp(req)}:${name}`, 10], [`login:${name}`, 50], [`login:${visitorIp(req)}`, 100]];
  for (const [key, limit] of tries) allowOnly(key, limit, 15);

  const user = await findByLogin(login); // email or username
  // The same work and the same answer whether or not the account exists
  const right = await bcrypt.compare(typeof password === 'string' ? password : '', user?.passwordHash ?? (await NO_ACCOUNT));
  if (!user || !right) throw new HttpError(401, 'Wrong email, username or password');
  tries.forEach(([key]) => uncount(key));

  // Non-admin users must pick their own role on the login form; admins may pick any
  if (role && user.role !== role && user.role !== 'admin') throw new HttpError(401, `This is a ${user.role} account. Choose "${user.role}" above and try again.`);
  await refuseBlocked(user, 403);
  res.json(session(user));
}));

/** What Google says about the person, when the token is real and the address is proven */
async function readGoogleToken(header = '') {
  if (!googleAuth) throw new HttpError(503, 'Google sign-in is not available right now');
  const google = await googleAuth.verifyIdToken(header.replace(/^Bearer /, '')).catch((error) => {
    throw new HttpError(401, error?.code === 'auth/id-token-expired' ? 'Token expired. Please try again.' : 'Google sign-in failed. Please try again.');
  });
  const email = cleanEmail(google.email);
  if (!email || !google.email_verified) throw new HttpError(403, 'Google has not confirmed this email address');
  return { email, name: cleanText(google.name, 100) || email.split('@')[0], picture: google.picture };
}

// Google Sign-in / Sign-up using Firebase ID token
router.post('/google', route(async (req, res) => {
  allowOnly(`google:${visitorIp(req)}`, 60, 15);
  const google = await readGoogleToken(req.headers.authorization);

  let user = await User.findOne({ email: google.email });
  const isNewUser = !user;
  if (!user) {
    const role: SignupRole = req.body.role === 'doctor' ? 'doctor' : 'patient';
    await requireOpenSignup(role);
    user = await createAccount({
      name: google.name,
      email: google.email,
      username: await usernameFrom(google.name),
      passwordHash: await hashPassword(),
      emailVerified: true,
      role,
      avatar: google.picture,
    });
  }
  await refuseBlocked(user, 403);

  if (user.emailVerified === false) {
    // Somebody signed up with this address without proving it is theirs: only its owner stays in
    Object.assign(user, { emailVerified: true, passwordHash: await hashPassword(), passwordChangedAt: new Date() });
    await user.save();
    void sendPasswordClosed(user);
  }
  res.json({ ...session(user), isNewUser });
}));

// Get current user profile
router.get('/me', requireAuth, (req, res) => {
  res.json({ user: toProfile(req.account!) });
});

// Update user profile. The photo is changed through /api/profile-photo and the email address through /api/account/email.
router.put('/profile', requireAuth, route(async (req, res) => {
  const { body } = req;
  const user = req.account!;
  user.set(onlySent({
    name: cleanText(body.name, 100) || user.name,
    username: body.username ? await chosenUsername(body.username, user) : user.username,
    phone: optionalText(body.phone, 20),
    dateOfBirth: birthDate(body.dateOfBirth),
    address: optionalText(body.address, 300),
    bloodType: optionalText(body.bloodType, 10),
    allergies: optionalText(body.allergies, 500),
    emergencyContact: optionalText(body.emergencyContact, 100),
    gender: optionalText(body.gender, 30),
  }));
  await user.save();
  res.json({ user: toProfile(user), message: 'Profile updated successfully' });
}));

export default router;
