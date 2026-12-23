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
      /** Set by requireAdmin */
      adminUser?: IUser;
    }
  }
}

export function requireAuth(req: Request, res: Response, next: NextFunction) {
  const header = req.headers.authorization;
  const token = header?.startsWith('Bearer ') ? header.slice(7) : undefined;
  if (!token) return res.status(401).json({ message: 'Missing token' });
  try {
    const payload = jwt.verify(token, env.jwtSecret) as AuthPayload;
    req.auth = payload;
    next();
  } catch {
    return res.status(401).json({ message: 'Invalid token' });
  }
}

/**
 * Admin-only routes: a valid token AND an active admin account in the database
 * (so a blocked or demoted admin loses access immediately). Sets req.adminUser.
 */
export function requireAdmin(req: Request, res: Response, next: NextFunction) {
  requireAuth(req, res, async () => {
    try {
      const user = await User.findById(req.auth!.userId).select('-passwordHash');
      if (!user || user.role !== 'admin' || user.isBlocked) {
        return res.status(403).json({ message: 'Admin access required' });
      }
      req.adminUser = user;
      next();
    } catch {
      res.status(500).json({ message: 'Server error' });
    }
  });
}




