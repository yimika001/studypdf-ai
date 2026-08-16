import { randomUUID } from 'node:crypto';
import type { Request, Response, NextFunction } from 'express';
import { logger } from '../config/logger.js';

const REQUEST_ID_PATTERN = /^[A-Za-z0-9_-]{1,64}$/;

export function requestId(req: Request, res: Response, next: NextFunction): void {
  const supplied = req.header('X-Request-Id');
  const id = supplied && REQUEST_ID_PATTERN.test(supplied) ? supplied : randomUUID();
  req.id = id;
  req.log = logger.child({ requestId: id });
  res.setHeader('X-Request-Id', id);
  next();
}