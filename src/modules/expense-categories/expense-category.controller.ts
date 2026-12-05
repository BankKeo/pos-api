import type { Request, Response } from 'express';

import { AppError } from '../../utils/app-error.js';
import type {
  CreateExpenseCategoryInput,
  ExpenseCategoryListQuery,
  UpdateExpenseCategoryInput,
} from './expense-category.schemas.js';
import * as expenseCategoryService from './expense-category.service.js';

function actor(req: Request) {
  if (!req.user) {
    throw new AppError(401, 'Authentication required', 'UNAUTHORIZED');
  }
  return req.user;
}

export async function list(req: Request, res: Response): Promise<void> {
  const result = await expenseCategoryService.listExpenseCategories(
    actor(req),
    req.validatedQuery as ExpenseCategoryListQuery,
  );
  res.status(200).json(result);
}

export async function detail(req: Request, res: Response): Promise<void> {
  const category = await expenseCategoryService.getExpenseCategory(
    actor(req),
    req.params.id as string,
  );
  res.status(200).json({ data: category });
}

export async function create(req: Request, res: Response): Promise<void> {
  const category = await expenseCategoryService.createExpenseCategory(
    actor(req),
    req.body as CreateExpenseCategoryInput,
    req.ip,
  );
  res.status(201).json({ data: category });
}

export async function update(req: Request, res: Response): Promise<void> {
  const category = await expenseCategoryService.updateExpenseCategory(
    actor(req),
    req.params.id as string,
    req.body as UpdateExpenseCategoryInput,
    req.ip,
  );
  res.status(200).json({ data: category });
}

export async function remove(req: Request, res: Response): Promise<void> {
  await expenseCategoryService.deleteExpenseCategory(actor(req), req.params.id as string, req.ip);
  res.status(204).send();
}
