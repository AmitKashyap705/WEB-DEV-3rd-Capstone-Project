import crypto from 'node:crypto';
import type { NextFunction, Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import { db } from '../db.ts';
import type { JwtPayload, UserRole, UserRow } from '../types.ts';

const JWT_SECRET = process.env.JWT_SECRET || crypto.randomBytes(32).toString('hex');

export interface AuthenticatedRequest extends Request {
  authUser?: {
    id: string;
    email: string;
    role: UserRole;
    fullName: string;
    storeName: string | null;
  };
}

export function signAuthToken(payload: JwtPayload): string {
  return jwt.sign(payload, JWT_SECRET, { expiresIn: '12h' });
}

export function authenticate(req: AuthenticatedRequest, res: Response, next: NextFunction): void {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) {
    res.status(401).json({ success: false, message: 'Authentication required. Provide a Bearer token.' });
    return;
  }

  const token = header.slice('Bearer '.length).trim();
  if (!token) {
    res.status(401).json({ success: false, message: 'Invalid Bearer token.' });
    return;
  }

  try {
    const decoded = jwt.verify(token, JWT_SECRET) as JwtPayload;
    const user = db
      .prepare('SELECT id, email, full_name, role, status, store_name FROM users WHERE id = ?')
      .get(decoded.sub) as Pick<UserRow, 'id' | 'email' | 'full_name' | 'role' | 'status' | 'store_name'> | undefined;

    if (!user) {
      res.status(401).json({ success: false, message: 'User account not found.' });
      return;
    }

    if (user.status !== 'active') {
      res.status(403).json({ success: false, message: 'Account is suspended. Contact platform administration.' });
      return;
    }

    req.authUser = {
      id: user.id,
      email: user.email,
      role: user.role,
      fullName: user.full_name,
      storeName: user.store_name,
    };
    next();
  } catch {
    res.status(401).json({ success: false, message: 'Session expired or invalid token.' });
  }
}

export function optionalAuthenticate(req: AuthenticatedRequest, _res: Response, next: NextFunction): void {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) {
    next();
    return;
  }
  const token = header.slice('Bearer '.length).trim();
  if (!token) {
    next();
    return;
  }
  try {
    const decoded = jwt.verify(token, JWT_SECRET) as JwtPayload;
    const user = db
      .prepare('SELECT id, email, full_name, role, status, store_name FROM users WHERE id = ?')
      .get(decoded.sub) as Pick<UserRow, 'id' | 'email' | 'full_name' | 'role' | 'status' | 'store_name'> | undefined;
    if (user && user.status === 'active') {
      req.authUser = {
        id: user.id,
        email: user.email,
        role: user.role,
        fullName: user.full_name,
        storeName: user.store_name,
      };
    }
  } catch {
    // Ignore invalid optional token
  }
  next();
}

export function requireRole(...allowedRoles: UserRole[]) {
  return (req: AuthenticatedRequest, res: Response, next: NextFunction): void => {
    if (!req.authUser) {
      res.status(401).json({ success: false, message: 'Authentication required.' });
      return;
    }
    if (!allowedRoles.includes(req.authUser.role)) {
      res.status(403).json({
        success: false,
        message: `Access denied. Required role: ${allowedRoles.join(' or ')}.`,
      });
      return;
    }
    next();
  };
}
