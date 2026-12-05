import type { RequestHandler } from 'express';

import { buildAuthUser } from '../modules/auth/auth.service.js';
import { AppError } from '../utils/app-error.js';
import { verifyAccessToken } from '../utils/tokens.js';

export const authenticate: RequestHandler = async (req, _res, next) => {
  const header = req.headers.authorization;

  if (!header?.startsWith('Bearer ')) {
    next(new AppError(401, 'Authentication required', 'UNAUTHORIZED'));
    return;
  }

  let userId: string;

  try {
    userId = verifyAccessToken(header.slice('Bearer '.length)).sub;
  } catch {
    next(new AppError(401, 'Invalid or expired access token', 'UNAUTHORIZED'));
    return;
  }

  const user = await buildAuthUser(userId);

  if (!user) {
    next(new AppError(401, 'User account is not available', 'UNAUTHORIZED'));
    return;
  }

  req.user = user;
  next();
};
