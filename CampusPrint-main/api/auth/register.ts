import type { Request, Response } from 'express';
import { handleExpressRequest } from '../../serverless/handler.ts';

export default function handler(req: Request, res: Response) {
  return handleExpressRequest(req, res);
}
