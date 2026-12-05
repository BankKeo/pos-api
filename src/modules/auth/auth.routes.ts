import { Router } from 'express';

import { authenticate } from '../../middleware/authenticate.js';
import { authRateLimiter } from '../../middleware/rate-limit.js';
import { validateBody } from '../../middleware/validate.js';
import { changePassword, login, logout, me, refresh } from './auth.controller.js';
import { changePasswordSchema, loginSchema, refreshTokenSchema } from './auth.schemas.js';

export const authRouter = Router();

authRouter.post('/login', authRateLimiter, validateBody(loginSchema), login);
authRouter.post('/refresh', authRateLimiter, validateBody(refreshTokenSchema), refresh);
authRouter.post('/logout', authRateLimiter, validateBody(refreshTokenSchema), logout);
authRouter.get('/me', authenticate, me);
authRouter.post(
  '/change-password',
  authenticate,
  authRateLimiter,
  validateBody(changePasswordSchema),
  changePassword,
);
