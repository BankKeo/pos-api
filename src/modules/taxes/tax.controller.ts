import type { Request, Response } from 'express';

import { AppError } from '../../utils/app-error.js';
import type { CreateTaxInput, TaxListQuery, UpdateTaxInput } from './tax.schemas.js';
import * as taxService from './tax.service.js';

function actor(req: Request) {
  if (!req.user) {
    throw new AppError(401, 'Authentication required', 'UNAUTHORIZED');
  }
  return req.user;
}

export async function list(req: Request, res: Response): Promise<void> {
  const result = await taxService.listTaxes(req.validatedQuery as TaxListQuery);
  res.status(200).json(result);
}

export async function detail(req: Request, res: Response): Promise<void> {
  const tax = await taxService.getTax(req.params.id as string);
  res.status(200).json({ data: tax });
}

export async function create(req: Request, res: Response): Promise<void> {
  const tax = await taxService.createTax(actor(req), req.body as CreateTaxInput, req.ip);
  res.status(201).json({ data: tax });
}

export async function update(req: Request, res: Response): Promise<void> {
  const tax = await taxService.updateTax(
    actor(req),
    req.params.id as string,
    req.body as UpdateTaxInput,
    req.ip,
  );
  res.status(200).json({ data: tax });
}

export async function activate(req: Request, res: Response): Promise<void> {
  const tax = await taxService.setTaxActive(actor(req), req.params.id as string, true, req.ip);
  res.status(200).json({ data: tax });
}

export async function deactivate(req: Request, res: Response): Promise<void> {
  const tax = await taxService.setTaxActive(actor(req), req.params.id as string, false, req.ip);
  res.status(200).json({ data: tax });
}

export async function remove(req: Request, res: Response): Promise<void> {
  await taxService.deleteTax(actor(req), req.params.id as string, req.ip);
  res.status(204).send();
}
