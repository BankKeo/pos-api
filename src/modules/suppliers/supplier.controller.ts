import type { Request, Response } from 'express';

import { AppError } from '../../utils/app-error.js';
import type {
  CreateSupplierInput,
  SupplierListQuery,
  UpdateSupplierInput,
} from './supplier.schemas.js';
import * as supplierService from './supplier.service.js';

function actor(req: Request) {
  if (!req.user) {
    throw new AppError(401, 'Authentication required', 'UNAUTHORIZED');
  }
  return req.user;
}

export async function list(req: Request, res: Response): Promise<void> {
  const result = await supplierService.listSuppliers(req.validatedQuery as SupplierListQuery);
  res.status(200).json(result);
}

export async function detail(req: Request, res: Response): Promise<void> {
  const supplier = await supplierService.getSupplier(req.params.id as string);
  res.status(200).json({ data: supplier });
}

export async function create(req: Request, res: Response): Promise<void> {
  const supplier = await supplierService.createSupplier(
    actor(req),
    req.body as CreateSupplierInput,
    req.ip,
  );
  res.status(201).json({ data: supplier });
}

export async function update(req: Request, res: Response): Promise<void> {
  const supplier = await supplierService.updateSupplier(
    actor(req),
    req.params.id as string,
    req.body as UpdateSupplierInput,
    req.ip,
  );
  res.status(200).json({ data: supplier });
}

export async function activate(req: Request, res: Response): Promise<void> {
  const supplier = await supplierService.setSupplierActive(
    actor(req),
    req.params.id as string,
    true,
    req.ip,
  );
  res.status(200).json({ data: supplier });
}

export async function deactivate(req: Request, res: Response): Promise<void> {
  const supplier = await supplierService.setSupplierActive(
    actor(req),
    req.params.id as string,
    false,
    req.ip,
  );
  res.status(200).json({ data: supplier });
}

export async function remove(req: Request, res: Response): Promise<void> {
  await supplierService.deleteSupplier(actor(req), req.params.id as string, req.ip);
  res.status(204).send();
}
