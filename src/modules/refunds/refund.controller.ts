import type { Request, Response } from 'express';

import { AppError } from '../../utils/app-error.js';
import type { CreateRefundInput, RefundListQuery } from './refund.schemas.js';
import * as refundService from './refund.service.js';

function actor(req: Request) {
  if (!req.user) {
    throw new AppError(401, 'Authentication required', 'UNAUTHORIZED');
  }
  return req.user;
}

export async function list(req: Request, res: Response): Promise<void> {
  const result = await refundService.listRefunds(actor(req), req.validatedQuery as RefundListQuery);
  res.status(200).json(result);
}

export async function detail(req: Request, res: Response): Promise<void> {
  const refund = await refundService.getRefund(actor(req), req.params.id as string);
  res.status(200).json({ data: refund });
}

export async function create(req: Request, res: Response): Promise<void> {
  const refund = await refundService.createRefund(
    actor(req),
    req.body as CreateRefundInput,
    req.ip,
  );
  res.status(201).json({ data: refund });
}

export async function complete(req: Request, res: Response): Promise<void> {
  const refund = await refundService.completeRefund(actor(req), req.params.id as string, req.ip);
  res.status(200).json({ data: refund });
}

export async function cancel(req: Request, res: Response): Promise<void> {
  const refund = await refundService.cancelRefund(actor(req), req.params.id as string, req.ip);
  res.status(200).json({ data: refund });
}
