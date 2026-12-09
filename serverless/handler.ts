import type { Request, Response } from 'express';
import { createApp } from '../server.ts';

let appPromise: ReturnType<typeof createApp> | undefined;

/**
 * Shared Express handler for Vercel API route files.
 * The explicit files under api/auth ensure nested auth URLs are discovered.
 */
export async function handleExpressRequest(req: Request, res: Response) {
  appPromise ??= createApp();
  const app = await appPromise;
  return app(req, res);
}
