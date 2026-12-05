import type { Request, Response } from 'express';

import { AppError } from '../../utils/app-error.js';
import type {
  CreateStockCountInput,
  StockCountListQuery,
  UpdateStockCountInput,
} from './stock-count.schemas.js';
import * as stockCountService from './stock-count.service.js';

function actor(req: Request) {
  if (!req.user) {
    throw new AppError(401, 'Authentication required', 'UNAUTHORIZED');
  }
  return req.user;
}

export async function list(req: Request, res: Response): Promise<void> {
  const result = await stockCountService.listStockCounts(
    actor(req),
    req.validatedQuery as StockCountListQuery,
  );
  res.status(200).json(result);
}

export async function detail(req: Request, res: Response): Promise<void> {
  const count = await stockCountService.getStockCount(actor(req), req.params.id as string);
  res.status(200).json({ data: count });
}

export async function create(req: Request, res: Response): Promise<void> {
  const count = await stockCountService.createStockCount(
    actor(req),
    req.body as CreateStockCountInput,
    req.ip,
  );
  res.status(201).json({ data: count });
}

export async function update(req: Request, res: Response): Promise<void> {
  const count = await stockCountService.updateStockCount(
    actor(req),
    req.params.id as string,
    req.body as UpdateStockCountInput,
    req.ip,
  );
  res.status(200).json({ data: count });
}

export async function approve(req: Request, res: Response): Promise<void> {
  const count = await stockCountService.approveStockCount(
    actor(req),
    req.params.id as string,
    req.ip,
  );
  res.status(200).json({ data: count });
}

export async function cancel(req: Request, res: Response): Promise<void> {
  const count = await stockCountService.cancelStockCount(
    actor(req),
    req.params.id as string,
    req.ip,
  );
  res.status(200).json({ data: count });
}
