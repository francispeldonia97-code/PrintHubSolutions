import { createHash } from 'node:crypto';
import type { Express, Request, Response } from 'express';
import rateLimit from 'express-rate-limit';
import bcrypt from 'bcryptjs';
import { jwtVerify, SignJWT } from 'jose';
import { requireAdmin, requireAuth } from './auth.ts';
import { dbStore } from './db.ts';

// One-time links for password reset and email verification. The admin sends them by Gmail.
type Purpose = 'reset' | 'verify';
const LIFETIME: Record<Purpose, string> = { reset: '1h', verify: '3d' };

// A different key from session cookies, so a link can never be used to sign in.
function linkKey(): Uint8Array {
  const secret = process.env.SESSION_SECRET?.trim();
  if (!secret || secret.length < 32) throw new Error('SESSION_SECRET must be configured with at least 32 characters.');
  return createHash('sha256').update(`account-link:${secret}`).digest();
}

// Changes whenever the password changes, which kills any older reset link.
const stamp = (passwordHash: string) => createHash('sha256').update(passwordHash).digest('hex').slice(0, 24);

async function readLink(token: unknown, purpose: Purpose) {
  if (typeof token !== 'string' || token.length > 1000) return null;
  try {
    const { payload } = await jwtVerify(token, linkKey(), { algorithms: ['HS256'] });
    if (payload.purpose !== purpose || typeof payload.email !== 'string') return null;
    const account = await dbStore.findAuthAccountByEmail(payload.email);
    return account && account.uid === payload.sub && stamp(account.passwordHash) === payload.stamp ? account : null;
  } catch {
    return null;
  }
}

const INVALID = 'This link is invalid or has expired. Please ask for a new one.';

export function registerAccountLinks(app: Express): void {
  app.use('/api/account', rateLimit({ windowMs: 15 * 60 * 1000, limit: 20, standardHeaders: true, legacyHeaders: false }));

  const makeToken = (account: { uid: string; passwordHash: string }, email: string, purpose: Purpose) =>
    new SignJWT({ purpose, email, stamp: stamp(account.passwordHash) })
      .setProtectedHeader({ alg: 'HS256' })
      .setSubject(account.uid)
      .setIssuedAt()
      .setExpirationTime(LIFETIME[purpose])
      .sign(linkKey());

  // Anyone can ask. The reply is the same either way, so it never reveals which emails have accounts.
  app.post('/api/account/request', async (req: Request, res: Response) => {
    const email = String(req.body?.email || '').trim().toLowerCase().slice(0, 254);
    const purpose: Purpose = req.body?.purpose === 'verify' ? 'verify' : 'reset';
    try {
      const account = email ? await dbStore.findAuthAccountByEmail(email) : null;
      if (account) await dbStore.saveAccountRequest(email, purpose);
      res.json({ ok: true });
    } catch (error) {
      console.error('Account request failed:', error);
      // The usual cause: supabase/add_email_verification.sql has not been run yet, so the table is missing.
      const message = error instanceof Error ? error.message : '';
      if (/account_requests/i.test(message) && /(does not exist|schema cache|not find)/i.test(message)) {
        res.status(503).json({ error: 'Password reset and email verification are not set up yet. The administrator needs to run supabase/add_email_verification.sql in Supabase.' });
        return;
      }
      res.status(503).json({ error: 'Could not send your request. Please try again.' });
    }
  });

  // Admin: waiting requests, each with a fresh link ready to put in an email.
  app.get('/api/admin/account-requests', requireAuth, requireAdmin, async (_req: Request, res: Response) => {
    try {
      const requests = [];
      for (const item of await dbStore.listAccountRequests()) {
        const account = await dbStore.findAuthAccountByEmail(item.email);
        if (account) requests.push({ ...item, token: await makeToken(account, item.email, item.purpose) });
      }
      res.set('Cache-Control', 'no-store').json({ requests });
    } catch (error) {
      console.error('Listing account requests failed:', error);
      res.status(503).json({ error: 'Could not load requests. Has the SQL script been run?' });
    }
  });

  app.delete('/api/admin/account-requests', requireAuth, requireAdmin, async (req: Request, res: Response) => {
    try {
      await dbStore.deleteAccountRequest(String(req.body?.email || ''), req.body?.purpose === 'verify' ? 'verify' : 'reset');
      res.json({ ok: true });
    } catch (error) {
      console.error('Removing account request failed:', error);
      res.status(503).json({ error: 'Could not remove the request.' });
    }
  });

  app.post('/api/account/reset-password', async (req: Request, res: Response) => {
    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    if (password.length < 8 || Buffer.byteLength(password) > 72) {
      res.status(400).json({ error: 'Use a password with at least 8 characters (at most 72 bytes).' });
      return;
    }
    try {
      const account = await readLink(req.body?.token, 'reset');
      if (!account) {
        res.status(400).json({ error: INVALID });
        return;
      }
      await dbStore.updatePasswordHash(account.uid, await bcrypt.hash(password, 12));
      res.json({ ok: true });
    } catch (error) {
      console.error('Password reset failed:', error);
      res.status(503).json({ error: 'Could not reset the password. Please try again.' });
    }
  });

  app.post('/api/account/verify-email', async (req: Request, res: Response) => {
    try {
      const account = await readLink(req.body?.token, 'verify');
      if (!account) {
        res.status(400).json({ error: INVALID });
        return;
      }
      await dbStore.markEmailVerified(account.uid);
      res.json({ ok: true });
    } catch (error) {
      console.error('Email verification failed:', error);
      res.status(503).json({ error: 'Could not verify the email. Please try again.' });
    }
  });
}
