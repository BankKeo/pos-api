import type { Request, Response } from 'express';

import { AppError } from '../../utils/app-error.js';
import type { CreateUnitInput, UnitListQuery, UpdateUnitInput } from './unit.schemas.js';
import * as unitService from './unit.service.js';

function actor(req: Request) {
  if (!req.user) {
    throw new AppError(401, 'Authentication required', 'UNAUTHORIZED');
  }
  return req.user;
}

export async function list(req: Request, res: Response): Promise<void> {
  const result = await unitService.listUnits(req.validatedQuery as UnitListQuery);
  res.status(200).json(result);
}

export async function detail(req: Request, res: Response): Promise<void> {
  const unit = await unitService.getUnit(req.params.id as string);
  res.status(200).json({ data: unit });
}

export async function create(req: Request, res: Response): Promise<void> {
  const unit = await unitService.createUnit(actor(req), req.body as CreateUnitInput, req.ip);
  res.status(201).json({ data: unit });
}

export async function update(req: Request, res: Response): Promise<void> {
  const unit = await unitService.updateUnit(
    actor(req),
    req.params.id as string,
    req.body as UpdateUnitInput,
    req.ip,
  );
  res.status(200).json({ data: unit });
}

export async function activate(req: Request, res: Response): Promise<void> {
  const unit = await unitService.setUnitActive(actor(req), req.params.id as string, true, req.ip);
  res.status(200).json({ data: unit });
}

export async function deactivate(req: Request, res: Response): Promise<void> {
  const unit = await unitService.setUnitActive(actor(req), req.params.id as string, false, req.ip);
  res.status(200).json({ data: unit });
}

export async function remove(req: Request, res: Response): Promise<void> {
  await unitService.deleteUnit(actor(req), req.params.id as string, req.ip);
  res.status(204).send();
}
