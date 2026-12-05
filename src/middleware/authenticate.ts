import type { RequestHandler } from 'express';

import { verifyAccessToken } from '../utils/tokens.js';
import { AppError } from '../utils/app-error.js';

export const authenticate: RequestHandler = (req, _res, next) => {
  const header = req.headers.authorization;

  if (!header?.startsWith('Bearer ')) {
    next(new AppError(401, 'Authentication required', 'UNAUTHORIZED'));
    return;
  }

  try {
    const payload = verifyAccessToken(header.slice('Bearer '.length));
    req.user = { id: payload.sub, role: payload.role };
    next();
  } catch {
    next(new AppError(401, 'Invalid or expired access token', 'UNAUTHORIZED'));
  }
};
