import type { Request, Response } from 'express';
import { createApp } from '../server.ts';

let appPromise: ReturnType<typeof createApp> | undefined;

export default async function handler(req: Request, res: Response) {
  console.log("API FUNCTION HIT:", req.method, req.url);

  appPromise ??= createApp();
  const app = await appPromise;
  return app(req, res);
}
