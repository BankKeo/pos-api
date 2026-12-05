import type { Request, Response } from 'express';

import { AppError } from '../../utils/app-error.js';
import type {
  CreateWarehouseInput,
  UpdateWarehouseInput,
  WarehouseListQuery,
} from './warehouse.schemas.js';
import * as warehouseService from './warehouse.service.js';

function actor(req: Request) {
  if (!req.user) {
    throw new AppError(401, 'Authentication required', 'UNAUTHORIZED');
  }
  return req.user;
}

export async function list(req: Request, res: Response): Promise<void> {
  const result = await warehouseService.listWarehouses(
    actor(req),
    req.validatedQuery as WarehouseListQuery,
  );
  res.status(200).json(result);
}

export async function detail(req: Request, res: Response): Promise<void> {
  const warehouse = await warehouseService.getWarehouse(actor(req), req.params.id as string);
  res.status(200).json({ data: warehouse });
}

export async function create(req: Request, res: Response): Promise<void> {
  const warehouse = await warehouseService.createWarehouse(
    actor(req),
    req.body as CreateWarehouseInput,
    req.ip,
  );
  res.status(201).json({ data: warehouse });
}

export async function update(req: Request, res: Response): Promise<void> {
  const warehouse = await warehouseService.updateWarehouse(
    actor(req),
    req.params.id as string,
    req.body as UpdateWarehouseInput,
    req.ip,
  );
  res.status(200).json({ data: warehouse });
}

export async function activate(req: Request, res: Response): Promise<void> {
  const warehouse = await warehouseService.setWarehouseActive(
    actor(req),
    req.params.id as string,
    true,
    req.ip,
  );
  res.status(200).json({ data: warehouse });
}

export async function deactivate(req: Request, res: Response): Promise<void> {
  const warehouse = await warehouseService.setWarehouseActive(
    actor(req),
    req.params.id as string,
    false,
    req.ip,
  );
  res.status(200).json({ data: warehouse });
}

export async function remove(req: Request, res: Response): Promise<void> {
  await warehouseService.deleteWarehouse(actor(req), req.params.id as string, req.ip);
  res.status(204).send();
}
