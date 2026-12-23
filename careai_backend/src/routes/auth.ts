import { Router } from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import crypto from 'crypto';
import { User, IUser } from '../models/User.js';
import { Doctor } from '../models/Doctor.js';
import { env } from '../config/env.js';
import { requireAuth } from '../middleware/auth.js';
import { notifyNewDoctorRegistration, notifyNewPatientRegistration, notifyPatientProfileCompletion } from '../services/notificationService.js';
import firebaseAdmin from '../lib/firebaseAdmin.js';
import { getSettings, checkPasswordRules } from '../services/settingsService.js';

const router = Router();

/** Roles anyone can sign up as. Admins are created by the super admin only. */
const SELF_SIGNUP_ROLES = ['patient', 'doctor'] as const;
type SignupRole = typeof SELF_SIGNUP_ROLES[number];

/** The user object the frontend keeps after login */
function toSessionUser(user: IUser) {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    username: user.username,
    role: user.role,
    superAdmin: user.superAdmin || false,
    avatar: user.avatar,
    phone: user.phone,
    createdAt: user.createdAt,
  };
}

const signToken = (user: IUser) => jwt.sign({ userId: user.id, role: user.role }, env.jwtSecret, { expiresIn: '7d' });

/** Why this account may not log in (blocked user or blocked doctor profile), or null */
async function blockedReason(user: IUser): Promise<string | null> {
  const blocked = user.isBlocked || (user.role === 'doctor' && (await Doctor.exists({ user: user._id, isBlocked: true })));
  return blocked ? 'Your account has been blocked. Please contact administrator.' : null;
}

/** Is sign-up for this role switched on in Admin -> Settings? Returns an error message, or null */
async function registrationClosed(role: SignupRole): Promise<string | null> {
  const settings = await getSettings();
  if (role === 'doctor' && !settings.allowDoctorRegistration) return 'Doctor registration is currently closed.';
  if (role === 'patient' && !settings.allowUserRegistration) return 'Patient registration is currently closed.';
  return null;
}

/** Create the account (+ doctor profile) and send the welcome / admin notifications */
async function createAccount(data: { name: string; email: string; username: string; passwordHash: string; role: SignupRole; avatar?: string; specialization?: string; experience?: number; fee?: number }) {
  const user = await User.create({
    name: data.name,
    email: data.email,
    username: data.username,
    passwordHash: data.passwordHash,
    role: data.role,
    avatar: data.avatar || `https://api.dicebear.com/7.x/avataaars/svg?seed=${encodeURIComponent(data.username)}`,
  });

  if (data.role === 'doctor') {
    await Doctor.create({
      user: user._id,
      specialization: data.specialization || '',
      experience: data.experience,
      fee: data.fee,
      isApproved: false,
      profileCompleted: false,
    });
    notifyNewDoctorRegistration(user.name, user.id, user.email);
  } else {
    notifyNewPatientRegistration(user.name, user.id, user.email);
    notifyPatientProfileCompletion(user.id, user.name);
  }
  return user;
}

router.post('/signup', async (req, res) => {
  try {
    const { name, email, username, password, role, specialization, experience, fee } = req.body;
    if (!username || !email || !password || !role) {
      return res.status(400).json({ message: 'Missing required fields' });
    }
    if (!SELF_SIGNUP_ROLES.includes(role)) {
      return res.status(400).json({ message: 'You can sign up as a patient or a doctor' });
    }
    const closed = await registrationClosed(role);
    if (closed) return res.status(403).json({ message: closed });

    const passwordProblem = await checkPasswordRules(password);
    if (passwordProblem) return res.status(400).json({ message: passwordProblem });

    const existing = await User.findOne({ $or: [{ email }, { username }] });
    if (existing) {
      return res.status(409).json({ message: existing.email === email ? 'Email already registered' : 'Username already taken' });
    }

    const user = await createAccount({
      name: name || username,
      email,
      username,
      passwordHash: await bcrypt.hash(password, 10),
      role,
      specialization,
      experience: experience ? Number(experience) : undefined,
      fee: fee ? Number(fee) : undefined,
    });

    return res.status(201).json({ token: signToken(user), user: toSessionUser(user) });
  } catch (err) {
    console.error('Signup error:', err);
    return res.status(500).json({ message: 'Server error' });
  }
});

router.post('/login', async (req, res) => {
  try {
    const { email, password, role } = req.body;
    // Log in with email or username
    const user = await User.findOne({ $or: [{ email }, { username: email }] });
    if (!user) return res.status(401).json({ message: 'Invalid credentials' });

    // Non-admin users must pick their own role on the login form; admins may pick any
    if (role && user.role !== role && user.role !== 'admin') {
      return res.status(401).json({ message: 'Invalid role' });
    }

    const blocked = await blockedReason(user);
    if (blocked) return res.status(403).json({ message: blocked });

    if (!(await bcrypt.compare(password || '', user.passwordHash))) {
      return res.status(401).json({ message: 'Invalid credentials' });
    }
    return res.json({ token: signToken(user), user: toSessionUser(user) });
  } catch (err) {
    return res.status(500).json({ message: 'Server error' });
  }
});

// Google Sign-in / Sign-up using Firebase ID token
router.post('/google', async (req, res) => {
  try {
    const authHeader = req.headers.authorization || '';
    const idToken = authHeader.startsWith('Bearer ') ? authHeader.split(' ')[1] : null;
    if (!idToken) return res.status(400).json({ message: 'Missing ID token' });

    if (!firebaseAdmin || !firebaseAdmin.auth) {
      return res.status(500).json({ message: 'Firebase Admin not configured on server. Please contact administrator.' });
    }

    let decoded;
    try {
      decoded = await firebaseAdmin.auth().verifyIdToken(idToken);
    } catch (err: any) {
      const expired = err?.code === 'auth/id-token-expired';
      return res.status(401).json({ message: expired ? 'Token expired. Please try again.' : 'Invalid ID token' });
    }

    const email = decoded.email;
    if (!email) return res.status(400).json({ message: 'Email not provided by Google' });
    const name = decoded.name || email.split('@')[0];

    let user = await User.findOne({ email });
    const isNewUser = !user;

    if (!user) {
      const role: SignupRole = req.body.role === 'doctor' ? 'doctor' : 'patient';
      const closed = await registrationClosed(role);
      if (closed) return res.status(403).json({ message: closed });

      // Unique username from the Google name
      const baseUsername = name.replace(/\s+/g, '').toLowerCase();
      let username = baseUsername;
      for (let suffix = 1; await User.exists({ username }); suffix++) username = `${baseUsername}${suffix}`;

      user = await createAccount({
        name,
        email,
        username,
        // Google users sign in with Google; a random password hash keeps password login closed
        passwordHash: await bcrypt.hash(crypto.randomBytes(32).toString('hex'), 10),
        role,
        avatar: decoded.picture,
      });
    }

    const blocked = await blockedReason(user);
    if (blocked) return res.status(403).json({ message: blocked });

    return res.json({ token: signToken(user), user: toSessionUser(user), isNewUser });
  } catch (err) {
    console.error('Google auth error:', err);
    return res.status(500).json({ message: 'Google sign-in failed. Please try again.' });
  }
});

// Get current user profile
router.get('/me', requireAuth, async (req, res) => {
  try {
    const user = await User.findById(req.auth!.userId).select('-passwordHash');
    if (!user) return res.status(404).json({ message: 'User not found' });
    
    // Return user with all profile fields
    const userResponse = {
      id: user._id,
      _id: user._id,
      name: user.name,
      email: user.email,
      username: user.username,
      role: user.role,
      superAdmin: user.superAdmin || false,
      phone: user.phone,
      avatar: user.avatar,
      dateOfBirth: user.dateOfBirth,
      address: user.address,
      bloodType: user.bloodType,
      allergies: user.allergies,
      emergencyContact: user.emergencyContact,
      gender: user.gender,
      createdAt: user.createdAt
    };
    
    res.json({ user: userResponse });
  } catch (err) {
    return res.status(500).json({ message: 'Server error' });
  }
});

// Update user profile
router.put('/profile', requireAuth, async (req, res) => {
  try {
    const { name, username, phone, dateOfBirth, address, bloodType, allergies, emergencyContact, avatar, email, gender } = req.body;
    
    const updateData: any = { 
      name, 
      phone, 
      dateOfBirth, 
      address,
      bloodType,
      allergies,
      emergencyContact,
      gender
    };
    
    // Only update avatar if it's provided (even if empty string to allow removal)
    if (avatar !== undefined) {
      updateData.avatar = avatar;
    }
    
    // Allow email update
    if (email !== undefined) {
      // Check if email is already in use by another user
      const existingUser = await User.findOne({ email, _id: { $ne: req.auth!.userId } });
      if (existingUser) {
        return res.status(400).json({ message: 'Email already in use' });
      }
      updateData.email = email;
    }
    
    // Allow username update
    if (username !== undefined && username !== '') {
      // Check if username is already in use by another user
      const existingUser = await User.findOne({ username, _id: { $ne: req.auth!.userId } });
      if (existingUser) {
        return res.status(400).json({ message: 'Username already taken' });
      }
      updateData.username = username;
    }
    
    const user = await User.findByIdAndUpdate(
      req.auth!.userId,
      updateData,
      { new: true }
    ).select('-passwordHash');
    
    if (!user) return res.status(404).json({ message: 'User not found' });
    res.json({ user, message: 'Profile updated successfully' });
  } catch (err) {
    return res.status(500).json({ message: 'Server error' });
  }
});

// Change password
router.put('/change-password', requireAuth, async (req, res) => {
  try {
    const { currentPassword, newPassword } = req.body;
    
    if (!currentPassword || !newPassword) {
      return res.status(400).json({ message: 'Current and new passwords are required' });
    }
    
    const passwordProblem = await checkPasswordRules(newPassword);
    if (passwordProblem) return res.status(400).json({ message: passwordProblem });
    
    const user = await User.findById(req.auth!.userId);
    if (!user) return res.status(404).json({ message: 'User not found' });
    
    // Verify current password
    const isValid = await bcrypt.compare(currentPassword, user.passwordHash);
    if (!isValid) {
      return res.status(400).json({ message: 'Current password is incorrect' });
    }
    
    // Hash new password
    const newPasswordHash = await bcrypt.hash(newPassword, 10);
    user.passwordHash = newPasswordHash;
    await user.save();
    
    res.json({ message: 'Password changed successfully' });
  } catch (err) {
    return res.status(500).json({ message: 'Server error' });
  }
});

export default router;




