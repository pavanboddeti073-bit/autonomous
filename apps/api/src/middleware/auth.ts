import type { NextFunction, Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import type { UserRole } from '@resqswarm/shared-types';
import { env } from '../config/env.js';
import { store } from '../store/dataStore.js';

export interface AuthUser {
  id: string;
  email: string;
  role: UserRole;
  fullName: string;
}

declare global {
  namespace Express {
    interface Request {
      user?: AuthUser;
    }
  }
}

export const SENSITIVE_ROLES: UserRole[] = [
  'village_officer',
  'emergency_coordinator',
  'official',
  'admin',
];

export function signToken(user: AuthUser): string {
  return jwt.sign(
    { sub: user.id, email: user.email, role: user.role, fullName: user.fullName },
    env.JWT_SECRET,
    { expiresIn: '24h' }
  );
}

export function authenticate(req: Request, res: Response, next: NextFunction): void {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) {
    res.status(401).json({
      success: false,
      error: { code: 'UNAUTHORIZED', message: 'Authentication required' },
    });
    return;
  }

  const token = header.slice(7).trim();
  try {
    const payload = jwt.verify(token, env.JWT_SECRET) as {
      sub: string;
      email: string;
      role: UserRole;
      fullName: string;
    };
    const storedUser = store.users.get(payload.sub);
    if (storedUser && storedUser.accountStatus === 'suspended') {
      res.status(403).json({
        success: false,
        error: { code: 'ACCOUNT_SUSPENDED', message: 'Account is suspended' },
      });
      return;
    }

    req.user = {
      id: payload.sub,
      email: payload.email,
      role: storedUser ? storedUser.role : payload.role,
      fullName: storedUser ? storedUser.fullName : payload.fullName,
    };
    next();
  } catch {
    res.status(401).json({
      success: false,
      error: { code: 'INVALID_TOKEN', message: 'Invalid or expired token' },
    });
  }
}

export function optionalAuth(req: Request, _res: Response, next: NextFunction): void {
  const header = req.headers.authorization;
  if (header && header.startsWith('Bearer ')) {
    const token = header.slice(7).trim();
    try {
      const payload = jwt.verify(token, env.JWT_SECRET) as {
        sub: string;
        email: string;
        role: UserRole;
        fullName: string;
      };
      const storedUser = store.users.get(payload.sub);
      req.user = {
        id: payload.sub,
        email: payload.email,
        role: storedUser ? storedUser.role : payload.role,
        fullName: storedUser ? storedUser.fullName : payload.fullName,
      };
    } catch {
      // ignore invalid optional token
    }
  }
  next();
}

export function requireRole(...allowedRoles: UserRole[]) {
  return (req: Request, res: Response, next: NextFunction): void => {
    if (!req.user) {
      res.status(401).json({
        success: false,
        error: { code: 'UNAUTHORIZED', message: 'Authentication required' },
      });
      return;
    }
    if (!allowedRoles.includes(req.user.role)) {
      res.status(403).json({
        success: false,
        error: {
          code: 'FORBIDDEN',
          message: `Role '${req.user.role}' is not authorized for this operation`,
        },
      });
      return;
    }
    next();
  };
}
