import type { Request, Response } from 'express';

import { AppError } from '../../utils/app-error.js';
import * as stockService from './stock.service.js';
import type { StockListQuery } from './stock.schemas.js';

function actor(req: Request) {
  if (!req.user) {
    throw new AppError(401, 'Authentication required', 'UNAUTHORIZED');
  }
  return req.user;
}

export async function list(req: Request, res: Response): Promise<void> {
  const result = await stockService.listStockBalances(
    actor(req),
    req.validatedQuery as StockListQuery,
  );
  res.status(200).json(result);
}

export async function lowStock(req: Request, res: Response): Promise<void> {
  const result = await stockService.listLowStock(actor(req), req.validatedQuery as StockListQuery);
  res.status(200).json(result);
}

export async function byWarehouse(req: Request, res: Response): Promise<void> {
  const result = await stockService.listStockByWarehouse(
    actor(req),
    req.params.warehouseId as string,
    req.validatedQuery as StockListQuery,
  );
  res.status(200).json(result);
}

export async function byProduct(req: Request, res: Response): Promise<void> {
  const result = await stockService.getProductStock(actor(req), req.params.productId as string);
  res.status(200).json({ data: result });
}
