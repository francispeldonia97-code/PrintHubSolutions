import type { Request, Response, NextFunction } from 'express';
import { dbStore } from './db';
import { getSessionUid } from './session';

export const requireRole =
  (...roles: string[]) =>
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const uid = await getSessionUid(req);
      const user = uid ? await dbStore.findUserByUid(uid) : null;
      if (!user || user.status !== 'Active') {
        res.status(401).json({ error: 'Sign in required.' });
        return;
      }
      if (!roles.includes(user.role)) {
        res.status(403).json({ error: 'You do not have access to this resource.' });
        return;
      }
      res.locals.user = user;
      next();
    } catch (error) {
      console.error('Role check failed:', error);
      res.status(503).json({ error: 'Access check is temporarily unavailable.' });
    }
  };