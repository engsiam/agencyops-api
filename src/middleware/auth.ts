import { NextFunction, Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import { Role } from '../store';

export interface AuthUser {
  id: string;
  email: string;
  role: Role;
  clientId: string | null;
}

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request { user?: AuthUser }
  }
}

export const accessSecret = () => process.env.JWT_SECRET || 'agencyops-dev-secret';
export const refreshSecret = () => process.env.JWT_REFRESH_SECRET || 'agencyops-dev-refresh';

export function signTokens(u: AuthUser) {
  const payload = { sub: u.id, email: u.email, role: u.role, clientId: u.clientId };
  return {
    accessToken: jwt.sign(payload, accessSecret(), { expiresIn: '15m' }),
    refreshToken: jwt.sign(payload, refreshSecret(), { expiresIn: '7d' }),
  };
}

export function requireAuth(req: Request, res: Response, next: NextFunction) {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : '';
  if (!token) return res.status(401).json({ success: false, error: 'Missing bearer token' });
  try {
    const p = jwt.verify(token, accessSecret()) as any;
    req.user = { id: p.sub, email: p.email, role: p.role, clientId: p.clientId ?? null };
    return next();
  } catch {
    return res.status(401).json({ success: false, error: 'Invalid or expired token' });
  }
}

export function requireRole(...roles: Role[]) {
  return (req: Request, res: Response, next: NextFunction) => {
    if (!req.user || !roles.includes(req.user.role)) {
      return res.status(403).json({ success: false, error: 'Forbidden for your role' });
    }
    return next();
  };
}
