import type { Request, Response } from 'express';

import { AppError } from '../../utils/app-error.js';
import type {
  CreateRegisterInput,
  RegisterListQuery,
  UpdateRegisterInput,
} from './register.schemas.js';
import * as registerService from './register.service.js';

function actor(req: Request) {
  if (!req.user) {
    throw new AppError(401, 'Authentication required', 'UNAUTHORIZED');
  }
  return req.user;
}

export async function list(req: Request, res: Response): Promise<void> {
  const result = await registerService.listRegisters(
    actor(req),
    req.validatedQuery as RegisterListQuery,
  );
  res.status(200).json(result);
}

export async function detail(req: Request, res: Response): Promise<void> {
  const register = await registerService.getRegister(actor(req), req.params.id as string);
  res.status(200).json({ data: register });
}

export async function create(req: Request, res: Response): Promise<void> {
  const register = await registerService.createRegister(
    actor(req),
    req.body as CreateRegisterInput,
    req.ip,
  );
  res.status(201).json({ data: register });
}

export async function update(req: Request, res: Response): Promise<void> {
  const register = await registerService.updateRegister(
    actor(req),
    req.params.id as string,
    req.body as UpdateRegisterInput,
    req.ip,
  );
  res.status(200).json({ data: register });
}

export async function activate(req: Request, res: Response): Promise<void> {
  const register = await registerService.setRegisterActive(
    actor(req),
    req.params.id as string,
    true,
    req.ip,
  );
  res.status(200).json({ data: register });
}

export async function deactivate(req: Request, res: Response): Promise<void> {
  const register = await registerService.setRegisterActive(
    actor(req),
    req.params.id as string,
    false,
    req.ip,
  );
  res.status(200).json({ data: register });
}

export async function remove(req: Request, res: Response): Promise<void> {
  await registerService.deleteRegister(actor(req), req.params.id as string, req.ip);
  res.status(204).send();
}
