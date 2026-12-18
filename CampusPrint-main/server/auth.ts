import type { NextFunction, Request, Response } from 'express';
import { SignJWT, jwtVerify } from 'jose';
import { dbStore } from './db.ts';
import type { StoredUserRecord } from './db.ts';

const COOKIE_NAME = 'printhub_session';
const SESSION_TTL_SECONDS = 60 * 60 * 24 * 7;

function sessionSecret(): Uint8Array {
  const secret = process.env.SESSION_SECRET?.trim();
  if (!secret || secret.length < 32) {
    throw new Error('SESSION_SECRET must be configured with at least 32 characters.');
  }
  return new TextEncoder().encode(secret);
}

function readCookie(req: Request, name: string): string | null {
  const raw = req.headers.cookie || '';
  for (const part of raw.split(';')) {
    const [key, ...value] = part.trim().split('=');
    if (key === name) return decodeURIComponent(value.join('='));
  }
  return null;
}

export async function setSessionCookie(res: Response, uid: string): Promise<void> {
  const token = await new SignJWT({ typ: 'session' })
    .setProtectedHeader({ alg: 'HS256' })
    .setSubject(uid)
    .setIssuedAt()
    .setExpirationTime(`${SESSION_TTL_SECONDS}s`)
    .sign(sessionSecret());

  const secure = process.env.NODE_ENV === 'production' || Boolean(process.env.VERCEL);
  res.cookie(COOKIE_NAME, token, {
    httpOnly: true,
    secure,
    sameSite: 'lax',
    path: '/',
    maxAge: SESSION_TTL_SECONDS * 1000,
  });
}

export function clearSessionCookie(res: Response): void {
  const secure = process.env.NODE_ENV === 'production' || Boolean(process.env.VERCEL);
  res.clearCookie(COOKIE_NAME, {
    httpOnly: true,
    secure,
    sameSite: 'lax',
    path: '/',
  });
}

export interface AuthenticatedRequest extends Request {
  authUser?: StoredUserRecord;
}

export async function verifySessionUser(req: Request): Promise<StoredUserRecord | null> {
  const token = readCookie(req, COOKIE_NAME);
  if (!token) return null;

  const { payload } = await jwtVerify(token, sessionSecret(), {
    algorithms: ['HS256'],
  });
  const uid = typeof payload.sub === 'string' ? payload.sub : '';
  if (!uid) return null;

  let user = await dbStore.findUserByUid(uid);
  if (!user || user.status !== 'Active') return null;

  return user;
}

export async function requireAuth(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const user = await verifySessionUser(req);
    if (!user) {
      res.status(401).json({ error: 'Authentication required' });
      return;
    }
    req.authUser = user;
    next();
  } catch {
    res.status(401).json({ error: 'Invalid or expired session' });
  }
}

export function requireStaff(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): void {
  if (!req.authUser || (req.authUser.role !== 'staff' && req.authUser.role !== 'admin')) {
    res.status(403).json({ error: 'Staff permissions required' });
    return;
  }
  next();
}

export function requireAdmin(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): void {
  if (!req.authUser || req.authUser.role !== 'admin') {
    res.status(403).json({ error: 'Super Admin permissions required' });
    return;
  }
  next();
}
