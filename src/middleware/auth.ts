import crypto from 'node:crypto';
import type { Request, Response, NextFunction } from 'express';
import { eq } from 'drizzle-orm';
import { adminAuth } from '../lib/firebase-admin.ts';
import { db } from '../db/index.ts';
import { users } from '../db/schema.ts';

const OWNER_ADMIN_EMAIL = (process.env['ADMIN_EMAIL'] || 'devilkashyup@gmail.com').toLowerCase();

const SESSION_SECRET =
  process.env['SESSION_SIGNING_SECRET'] ||
  crypto.createHash('sha256').update(`${process.env['SQL_PASSWORD'] || 'hm'}-${process.env['SQL_HOST'] || 'local'}`).digest('hex');

export interface AuthenticatedUser {
  id: number;
  uid: string | null;
  email: string;
  fullName: string;
  phone: string | null;
  role: 'customer' | 'admin';
}

export interface AuthRequest extends Request {
  authUser?: AuthenticatedUser;
}

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  const parts = storedHash.split(':');
  if (parts.length !== 2) return false;
  const [salt, keyHex] = parts;
  const derived = crypto.scryptSync(password, salt, 64);
  const keyBuf = Buffer.from(keyHex, 'hex');
  if (derived.length !== keyBuf.length) return false;
  return crypto.timingSafeEqual(derived, keyBuf);
}

interface SessionPayload {
  userId: number;
  email: string;
  role: 'customer' | 'admin';
  exp: number;
}

export function signSessionToken(payload: Omit<SessionPayload, 'exp'>): string {
  const full: SessionPayload = {
    ...payload,
    exp: Date.now() + 1000 * 60 * 60 * 24 * 7,
  };
  const encoded = Buffer.from(JSON.stringify(full)).toString('base64url');
  const sig = crypto.createHmac('sha256', SESSION_SECRET).update(encoded).digest('base64url');
  return `hm.${encoded}.${sig}`;
}

export function verifySessionToken(token: string): SessionPayload | null {
  if (!token.startsWith('hm.')) return null;
  const parts = token.split('.');
  if (parts.length !== 3) return null;
  const [, encoded, sig] = parts;
  const expected = crypto.createHmac('sha256', SESSION_SECRET).update(encoded).digest('base64url');
  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expected);
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return null;
  }
  try {
    const parsed = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8')) as SessionPayload;
    if (!parsed.exp || parsed.exp < Date.now()) return null;
    return parsed;
  } catch {
    return null;
  }
}

export async function upsertFirebaseUser(
  uid: string,
  email: string,
  fullName?: string,
): Promise<AuthenticatedUser> {
  const normalizedEmail = email.toLowerCase();
  const isOwnerAdmin = normalizedEmail === OWNER_ADMIN_EMAIL;
  const existingByEmail = await db
    .select()
    .from(users)
    .where(eq(users.email, normalizedEmail))
    .limit(1);

  if (existingByEmail.length > 0) {
    const existing = existingByEmail[0];
    const nextRole = isOwnerAdmin ? 'admin' : existing.role;
    const [updated] = await db
      .update(users)
      .set({
        uid,
        role: nextRole,
        fullName: existing.fullName === 'Guest' && fullName ? fullName : existing.fullName,
      })
      .where(eq(users.id, existing.id))
      .returning();
    return {
      id: updated.id,
      uid: updated.uid,
      email: updated.email,
      fullName: updated.fullName,
      phone: updated.phone,
      role: updated.role === 'admin' ? 'admin' : 'customer',
    };
  }

  const [created] = await db
    .insert(users)
    .values({
      uid,
      email: normalizedEmail,
      fullName: fullName || normalizedEmail.split('@')[0],
      role: isOwnerAdmin ? 'admin' : 'customer',
    })
    .onConflictDoUpdate({
      target: users.uid,
      set: {
        email: normalizedEmail,
        role: isOwnerAdmin ? 'admin' : 'customer',
      },
    })
    .returning();

  return {
    id: created.id,
    uid: created.uid,
    email: created.email,
    fullName: created.fullName,
    phone: created.phone,
    role: created.role === 'admin' ? 'admin' : 'customer',
  };
}

async function resolveBearerUser(authHeader: string | undefined): Promise<AuthenticatedUser | null> {
  if (!authHeader || !authHeader.startsWith('Bearer ')) return null;
  const token = authHeader.slice('Bearer '.length).trim();
  if (!token) return null;

  if (token.startsWith('hm.')) {
    const session = verifySessionToken(token);
    if (!session) return null;
    if (session.userId === 0 && session.role === 'admin') {
      return {
        id: 0,
        uid: null,
        email: session.email,
        fullName: 'Store Administrator',
        phone: '',
        role: 'admin',
      };
    }
    const [row] = await db.select().from(users).where(eq(users.id, session.userId)).limit(1);
    if (!row) return null;
    return {
      id: row.id,
      uid: row.uid,
      email: row.email,
      fullName: row.fullName,
      phone: row.phone,
      role: row.role === 'admin' ? 'admin' : 'customer',
    };
  }

  try {
    const decoded = await adminAuth.verifyIdToken(token);
    const email = decoded.email || `${decoded.uid}@users.hampermaker.in`;
    return await upsertFirebaseUser(decoded.uid, email, decoded.name);
  } catch {
    return null;
  }
}

export const optionalAuth = async (
  req: AuthRequest,
  _res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const user = await resolveBearerUser(req.headers.authorization);
    if (user) {
      req.authUser = user;
    }
  } catch (err) {
    console.error('Optional auth resolution error:', err);
  }
  next();
};

export const requireAuth = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const user = await resolveBearerUser(req.headers.authorization);
    if (!user) {
      res.status(401).json({ error: 'Please sign in to continue.' });
      return;
    }
    req.authUser = user;
    next();
  } catch (error) {
    console.error('Auth verification error:', error);
    res.status(401).json({ error: 'Authentication verification failed.' });
  }
};

export const requireAdmin = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const user = await resolveBearerUser(req.headers.authorization);
    if (!user) {
      res.status(401).json({ error: 'Admin sign-in required.' });
      return;
    }
    if (user.role !== 'admin') {
      res.status(403).json({ error: 'Forbidden: Administrator access required.' });
      return;
    }
    req.authUser = user;
    next();
  } catch (error) {
    console.error('Admin verification error:', error);
    res.status(403).json({ error: 'Administrator verification failed.' });
  }
};
