import type { Request, Response } from 'express';

import { AppError } from '../../utils/app-error.js';
import type { ReceiptQuery } from './receipt.schemas.js';
import * as receiptService from './receipt.service.js';

function actor(req: Request) {
  if (!req.user) {
    throw new AppError(401, 'Authentication required', 'UNAUTHORIZED');
  }
  return req.user;
}

export async function get(req: Request, res: Response): Promise<void> {
  const receipt = await receiptService.getReceipt(
    actor(req),
    req.params.saleId as string,
    req.validatedQuery as ReceiptQuery,
  );
  res.status(200).json({ data: receipt });
}
