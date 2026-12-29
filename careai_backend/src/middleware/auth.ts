import type { RequestHandler } from 'express';
import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { HttpError } from '../lib/httpError.js';
import { Doctor } from '../models/Doctor.js';
import { User, type IUser, type UserRole } from '../models/User.js';

declare global {
  namespace Express {
    interface Request {
      auth?: { userId: string; role: UserRole };
      /** The signed-in account, set by requireAuth */
      account?: IUser;
    }
  }
}

const ALGORITHM = 'HS256';
export const signToken = (user: IUser) => jwt.sign({ userId: user.id }, env.jwtSecret, { algorithm: ALGORITHM, expiresIn: '7d' });

function readToken(header = ''): { userId: string; iat: number } {
  try {
    return jwt.verify(header.replace(/^Bearer /, ''), env.jwtSecret, { algorithms: [ALGORITHM] }) as { userId: string; iat: number };
  } catch {
    throw new HttpError(401, 'Please sign in');
  }
}

/** Refuses an account that an admin has blocked, or whose doctor profile is blocked */
export async function refuseBlocked(user: IUser, status: number) {
  const blocked = user.isBlocked || (user.role === 'doctor' && (await Doctor.exists({ user: user._id, isBlocked: true })));
  if (blocked) throw new HttpError(status, 'Your account has been blocked. Please contact administrator.');
}

/**
 * A valid token AND an account that may still use it. Tokens from before the last password change, of a
 * deleted account or of a blocked one stop working at once. The role is always the account's own.
 */
export const requireAuth: RequestHandler = async (req, _res, next) => {
  try {
    const { userId, iat } = readToken(req.headers.authorization);
    const user = await User.findById(userId);
    // Tokens carry whole seconds, so compare whole seconds
    const changedAt = Math.floor((user?.passwordChangedAt?.getTime() ?? 0) / 1000);
    if (!user || iat < changedAt) throw new HttpError(401, 'Your session has ended. Please sign in again.');
    await refuseBlocked(user, 401);
    req.auth = { userId: user.id, role: user.role };
    req.account = user;
    next();
  } catch (error) {
    next(error);
  }
};

/** Goes after requireAuth */
export const requireRole = (role: UserRole): RequestHandler => (req, _res, next) =>
  next(req.auth!.role === role ? undefined : new HttpError(403, `Only for ${role} accounts`));

export const requireAdmin = [requireAuth, requireRole('admin')];
