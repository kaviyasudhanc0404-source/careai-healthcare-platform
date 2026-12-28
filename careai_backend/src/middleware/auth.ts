import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { User, IUser } from '../models/User.js';

export interface AuthPayload {
  userId: string;
  role: 'patient' | 'doctor' | 'admin';
}

declare global {
  namespace Express {
    interface Request {
      auth?: AuthPayload;
      /** The signed-in account, set by requireAuth */
      account?: IUser;
    }
  }
}

export const signToken = (user: IUser) => jwt.sign({ userId: user.id, role: user.role }, env.jwtSecret, { expiresIn: '7d' });

/**
 * A valid token AND an account that still exists. Tokens from before the last password
 * change, or of a deleted account, stop working at once. Sets req.auth and req.account.
 */
export async function requireAuth(req: Request, res: Response, next: NextFunction) {
  const header = req.headers.authorization;
  const token = header?.startsWith('Bearer ') ? header.slice(7) : undefined;
  if (!token) return res.status(401).json({ message: 'Missing token' });

  let payload: AuthPayload & { iat: number };
  try {
    payload = jwt.verify(token, env.jwtSecret) as typeof payload;
  } catch {
    return res.status(401).json({ message: 'Invalid token' });
  }

  try {
    const user = await User.findById(payload.userId).select('-passwordHash');
    // Tokens carry whole seconds, so compare whole seconds
    const changedAt = Math.floor((user?.passwordChangedAt?.getTime() ?? 0) / 1000);
    if (!user || payload.iat < changedAt) {
      return res.status(401).json({ message: 'Your session has ended. Please sign in again.' });
    }
    req.auth = payload;
    req.account = user;
  } catch {
    return res.status(500).json({ message: 'Server error' });
  }
  next();
}

/** Admin-only routes: a blocked or demoted admin loses access immediately */
export function requireAdmin(req: Request, res: Response, next: NextFunction) {
  return requireAuth(req, res, () => {
    if (req.account!.role !== 'admin' || req.account!.isBlocked) {
      return res.status(403).json({ message: 'Admin access required' });
    }
    next();
  });
}
