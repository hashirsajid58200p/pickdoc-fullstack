import type { NextFunction, Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import { env } from '../../config/env.js';
import { ForbiddenError, UnauthorizedError } from '../errors.js';

export type AuthRole = 'PATIENT' | 'DOCTOR' | 'ADMIN';

export interface AuthPayload {
  sub: string;
  role: AuthRole;
  email: string;
  tv: number;
}

declare global {
  namespace Express {
    interface Request {
      auth?: {
        id: string;
        role: AuthRole;
        email: string;
        tokenVersion: number;
      };
      validatedQuery?: Record<string, unknown>;
      validatedParams?: Record<string, string>;
    }
  }
}

export function signAccessToken(payload: AuthPayload): string {
  return jwt.sign(payload, env.JWT_ACCESS_SECRET, {
    expiresIn: '15m',
    issuer: 'clinical-platform',
    audience: payload.role,
  });
}

export function signRefreshToken(payload: AuthPayload): string {
  return jwt.sign(payload, env.JWT_REFRESH_SECRET, {
    expiresIn: '7d',
    issuer: 'clinical-platform',
    audience: payload.role,
  });
}

export function verifyAccessToken(token: string): AuthPayload {
  const decoded = jwt.verify(token, env.JWT_ACCESS_SECRET, {
    issuer: 'clinical-platform',
  }) as AuthPayload;
  if (!decoded?.sub || !decoded?.role) {
    throw new UnauthorizedError('Invalid access token');
  }
  return decoded;
}

export function verifyRefreshToken(token: string): AuthPayload {
  const decoded = jwt.verify(token, env.JWT_REFRESH_SECRET, {
    issuer: 'clinical-platform',
  }) as AuthPayload;
  if (!decoded?.sub || !decoded?.role) {
    throw new UnauthorizedError('Invalid refresh token');
  }
  return decoded;
}

function extractBearerToken(req: Request): string | null {
  const header = req.headers.authorization;
  if (header && header.startsWith('Bearer ')) {
    return header.slice(7).trim();
  }
  return null;
}

export function requireAuth(req: Request, _res: Response, next: NextFunction): void {
  const token = extractBearerToken(req);
  if (!token) {
    next(new UnauthorizedError('Missing authentication token'));
    return;
  }

  try {
    const payload = verifyAccessToken(token);
    req.auth = {
      id: payload.sub,
      role: payload.role,
      email: payload.email,
      tokenVersion: payload.tv,
    };
    next();
  } catch {
    next(new UnauthorizedError('Invalid or expired authentication token'));
  }
}

export function optionalAuth(req: Request, _res: Response, next: NextFunction): void {
  const token = extractBearerToken(req);
  if (!token) {
    next();
    return;
  }
  try {
    const payload = verifyAccessToken(token);
    req.auth = {
      id: payload.sub,
      role: payload.role,
      email: payload.email,
      tokenVersion: payload.tv,
    };
  } catch {
    // Ignore expired optional tokens
  }
  next();
}

export function requireRole(...allowedRoles: AuthRole[]) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    if (!req.auth) {
      next(new UnauthorizedError());
      return;
    }
    if (!allowedRoles.includes(req.auth.role)) {
      next(new ForbiddenError(`Requires one of roles: ${allowedRoles.join(', ')}`));
      return;
    }
    next();
  };
}
