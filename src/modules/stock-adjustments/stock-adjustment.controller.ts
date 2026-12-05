import type { Request, Response } from 'express';

import { AppError } from '../../utils/app-error.js';
import type {
  CreateStockAdjustmentInput,
  StockAdjustmentListQuery,
  UpdateStockAdjustmentInput,
} from './stock-adjustment.schemas.js';
import * as stockAdjustmentService from './stock-adjustment.service.js';

function actor(req: Request) {
  if (!req.user) {
    throw new AppError(401, 'Authentication required', 'UNAUTHORIZED');
  }
  return req.user;
}

export async function list(req: Request, res: Response): Promise<void> {
  const result = await stockAdjustmentService.listStockAdjustments(
    actor(req),
    req.validatedQuery as StockAdjustmentListQuery,
  );
  res.status(200).json(result);
}

export async function detail(req: Request, res: Response): Promise<void> {
  const adjustment = await stockAdjustmentService.getStockAdjustment(
    actor(req),
    req.params.id as string,
  );
  res.status(200).json({ data: adjustment });
}

export async function create(req: Request, res: Response): Promise<void> {
  const adjustment = await stockAdjustmentService.createStockAdjustment(
    actor(req),
    req.body as CreateStockAdjustmentInput,
    req.ip,
  );
  res.status(201).json({ data: adjustment });
}

export async function update(req: Request, res: Response): Promise<void> {
  const adjustment = await stockAdjustmentService.updateStockAdjustment(
    actor(req),
    req.params.id as string,
    req.body as UpdateStockAdjustmentInput,
    req.ip,
  );
  res.status(200).json({ data: adjustment });
}

export async function approve(req: Request, res: Response): Promise<void> {
  const adjustment = await stockAdjustmentService.approveStockAdjustment(
    actor(req),
    req.params.id as string,
    req.ip,
  );
  res.status(200).json({ data: adjustment });
}

export async function cancel(req: Request, res: Response): Promise<void> {
  const adjustment = await stockAdjustmentService.cancelStockAdjustment(
    actor(req),
    req.params.id as string,
    req.ip,
  );
  res.status(200).json({ data: adjustment });
}
