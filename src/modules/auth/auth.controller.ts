import type { Request, Response } from 'express';

import { AppError } from '../../utils/app-error.js';
import * as authService from './auth.service.js';
import type { ChangePasswordInput, LoginInput, RefreshTokenInput } from './auth.schemas.js';

export async function login(req: Request, res: Response): Promise<void> {
  const result = await authService.login(req.body as LoginInput, req.ip);
  res.status(200).json({ data: result });
}

export async function refresh(req: Request, res: Response): Promise<void> {
  const { refreshToken } = req.body as RefreshTokenInput;
  const result = await authService.refresh(refreshToken);
  res.status(200).json({ data: result });
}

export async function logout(req: Request, res: Response): Promise<void> {
  const { refreshToken } = req.body as RefreshTokenInput;
  await authService.logout(refreshToken);
  res.status(204).send();
}

export async function me(req: Request, res: Response): Promise<void> {
  if (!req.user) {
    throw new AppError(401, 'Authentication required', 'UNAUTHORIZED');
  }

  const user = await authService.getCurrentUser(req.user.id);
  res.status(200).json({ data: user });
}

export async function changePassword(req: Request, res: Response): Promise<void> {
  if (!req.user) {
    throw new AppError(401, 'Authentication required', 'UNAUTHORIZED');
  }

  await authService.changePassword(req.user.id, req.body as ChangePasswordInput, req.ip);
  res.status(204).send();
}
