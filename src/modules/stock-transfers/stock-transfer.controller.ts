import type { Request, Response } from 'express';

import { AppError } from '../../utils/app-error.js';
import type { CreateStockTransferInput, StockTransferListQuery } from './stock-transfer.schemas.js';
import * as stockTransferService from './stock-transfer.service.js';

function actor(req: Request) {
  if (!req.user) {
    throw new AppError(401, 'Authentication required', 'UNAUTHORIZED');
  }
  return req.user;
}

export async function list(req: Request, res: Response): Promise<void> {
  const result = await stockTransferService.listStockTransfers(
    actor(req),
    req.validatedQuery as StockTransferListQuery,
  );
  res.status(200).json(result);
}

export async function detail(req: Request, res: Response): Promise<void> {
  const transfer = await stockTransferService.getStockTransfer(actor(req), req.params.id as string);
  res.status(200).json({ data: transfer });
}

export async function create(req: Request, res: Response): Promise<void> {
  const transfer = await stockTransferService.createStockTransfer(
    actor(req),
    req.body as CreateStockTransferInput,
    req.ip,
  );
  res.status(201).json({ data: transfer });
}

export async function approve(req: Request, res: Response): Promise<void> {
  const transfer = await stockTransferService.approveStockTransfer(
    actor(req),
    req.params.id as string,
    req.ip,
  );
  res.status(200).json({ data: transfer });
}

export async function complete(req: Request, res: Response): Promise<void> {
  const transfer = await stockTransferService.completeStockTransfer(
    actor(req),
    req.params.id as string,
    req.ip,
  );
  res.status(200).json({ data: transfer });
}

export async function cancel(req: Request, res: Response): Promise<void> {
  const transfer = await stockTransferService.cancelStockTransfer(
    actor(req),
    req.params.id as string,
    req.ip,
  );
  res.status(200).json({ data: transfer });
}
