import type { Request, Response } from 'express';

import { AppError } from '../../utils/app-error.js';
import type { CreateGoodsReceiptInput, GoodsReceiptListQuery } from './goods-receipt.schemas.js';
import * as goodsReceiptService from './goods-receipt.service.js';

function actor(req: Request) {
  if (!req.user) {
    throw new AppError(401, 'Authentication required', 'UNAUTHORIZED');
  }
  return req.user;
}

export async function list(req: Request, res: Response): Promise<void> {
  const result = await goodsReceiptService.listGoodsReceipts(
    actor(req),
    req.validatedQuery as GoodsReceiptListQuery,
  );
  res.status(200).json(result);
}

export async function detail(req: Request, res: Response): Promise<void> {
  const receipt = await goodsReceiptService.getGoodsReceipt(actor(req), req.params.id as string);
  res.status(200).json({ data: receipt });
}

export async function create(req: Request, res: Response): Promise<void> {
  const receipt = await goodsReceiptService.createGoodsReceipt(
    actor(req),
    req.body as CreateGoodsReceiptInput,
    req.ip,
  );
  res.status(201).json({ data: receipt });
}

export async function complete(req: Request, res: Response): Promise<void> {
  const receipt = await goodsReceiptService.completeGoodsReceipt(
    actor(req),
    req.params.id as string,
    req.ip,
  );
  res.status(200).json({ data: receipt });
}
