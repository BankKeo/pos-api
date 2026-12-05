import type { Request, Response } from 'express';

import { AppError } from '../../utils/app-error.js';
import type {
  CreateExpenseInput,
  ExpenseListQuery,
  UpdateExpenseInput,
} from './expense.schemas.js';
import * as expenseService from './expense.service.js';

function actor(req: Request) {
  if (!req.user) {
    throw new AppError(401, 'Authentication required', 'UNAUTHORIZED');
  }
  return req.user;
}

export async function list(req: Request, res: Response): Promise<void> {
  const result = await expenseService.listExpenses(
    actor(req),
    req.validatedQuery as ExpenseListQuery,
  );
  res.status(200).json(result);
}

export async function detail(req: Request, res: Response): Promise<void> {
  const expense = await expenseService.getExpense(actor(req), req.params.id as string);
  res.status(200).json({ data: expense });
}

export async function create(req: Request, res: Response): Promise<void> {
  const expense = await expenseService.createExpense(
    actor(req),
    req.body as CreateExpenseInput,
    req.ip,
  );
  res.status(201).json({ data: expense });
}

export async function update(req: Request, res: Response): Promise<void> {
  const expense = await expenseService.updateExpense(
    actor(req),
    req.params.id as string,
    req.body as UpdateExpenseInput,
    req.ip,
  );
  res.status(200).json({ data: expense });
}

export async function remove(req: Request, res: Response): Promise<void> {
  await expenseService.deleteExpense(actor(req), req.params.id as string, req.ip);
  res.status(204).send();
}
