import type { Request, Response } from 'express';

import { AppError } from '../../utils/app-error.js';
import type {
  CreateUserInput,
  ResetUserPasswordInput,
  UpdateUserInput,
  UserListQuery,
} from './user.schemas.js';
import * as userService from './user.service.js';

function actor(req: Request) {
  if (!req.user) {
    throw new AppError(401, 'Authentication required', 'UNAUTHORIZED');
  }
  return req.user;
}

export async function list(req: Request, res: Response): Promise<void> {
  const result = await userService.listUsers(actor(req), req.validatedQuery as UserListQuery);
  res.status(200).json(result);
}

export async function detail(req: Request, res: Response): Promise<void> {
  const user = await userService.getUser(actor(req), req.params.id as string);
  res.status(200).json({ data: user });
}

export async function create(req: Request, res: Response): Promise<void> {
  const user = await userService.createUser(actor(req), req.body as CreateUserInput, req.ip);
  res.status(201).json({ data: user });
}

export async function update(req: Request, res: Response): Promise<void> {
  const user = await userService.updateUser(
    actor(req),
    req.params.id as string,
    req.body as UpdateUserInput,
    req.ip,
  );
  res.status(200).json({ data: user });
}

export async function activate(req: Request, res: Response): Promise<void> {
  const user = await userService.setUserActive(actor(req), req.params.id as string, true, req.ip);
  res.status(200).json({ data: user });
}

export async function deactivate(req: Request, res: Response): Promise<void> {
  const user = await userService.setUserActive(actor(req), req.params.id as string, false, req.ip);
  res.status(200).json({ data: user });
}

export async function resetPassword(req: Request, res: Response): Promise<void> {
  const { newPassword } = req.body as ResetUserPasswordInput;
  await userService.resetUserPassword(actor(req), req.params.id as string, newPassword, req.ip);
  res.status(204).send();
}

export async function remove(req: Request, res: Response): Promise<void> {
  await userService.deleteUser(actor(req), req.params.id as string, req.ip);
  res.status(204).send();
}
