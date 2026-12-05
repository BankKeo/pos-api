import type { Request, Response } from 'express';

import { AppError } from '../../utils/app-error.js';
import type {
  CashTransactionListQuery,
  CreateCashTransactionInput,
} from './cash-transaction.schemas.js';
import * as cashTransactionService from './cash-transaction.service.js';

function actor(req: Request) {
  if (!req.user) {
    throw new AppError(401, 'Authentication required', 'UNAUTHORIZED');
  }
  return req.user;
}

export async function list(req: Request, res: Response): Promise<void> {
  const result = await cashTransactionService.listCashTransactions(
    actor(req),
    req.validatedQuery as CashTransactionListQuery,
  );
  res.status(200).json(result);
}

export async function detail(req: Request, res: Response): Promise<void> {
  const transaction = await cashTransactionService.getCashTransaction(
    actor(req),
    req.params.id as string,
  );
  res.status(200).json({ data: transaction });
}

export async function create(req: Request, res: Response): Promise<void> {
  const transaction = await cashTransactionService.createCashTransaction(
    actor(req),
    req.body as CreateCashTransactionInput,
    req.ip,
  );
  res.status(201).json({ data: transaction });
}
