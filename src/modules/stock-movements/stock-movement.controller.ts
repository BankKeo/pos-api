import type { Request, Response } from 'express';

import { AppError } from '../../utils/app-error.js';
import type { StockMovementListQuery } from './stock-movement.schemas.js';
import * as stockMovementService from './stock-movement.service.js';

function actor(req: Request) {
  if (!req.user) {
    throw new AppError(401, 'Authentication required', 'UNAUTHORIZED');
  }
  return req.user;
}

export async function list(req: Request, res: Response): Promise<void> {
  const result = await stockMovementService.listStockMovements(
    actor(req),
    req.validatedQuery as StockMovementListQuery,
  );
  res.status(200).json(result);
}

export async function detail(req: Request, res: Response): Promise<void> {
  const movement = await stockMovementService.getStockMovement(actor(req), req.params.id as string);
  res.status(200).json({ data: movement });
}
