import type { Request, Response } from 'express';

import { AppError } from '../../utils/app-error.js';
import type { PaymentListQuery } from './payment.schemas.js';
import * as paymentService from './payment.service.js';

function actor(req: Request) {
  if (!req.user) {
    throw new AppError(401, 'Authentication required', 'UNAUTHORIZED');
  }
  return req.user;
}

export async function list(req: Request, res: Response): Promise<void> {
  const result = await paymentService.listPayments(
    actor(req),
    req.validatedQuery as PaymentListQuery,
  );
  res.status(200).json(result);
}

export async function detail(req: Request, res: Response): Promise<void> {
  const payment = await paymentService.getPayment(actor(req), req.params.id as string);
  res.status(200).json({ data: payment });
}
