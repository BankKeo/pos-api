import type { Request, Response } from 'express';

import { AppError } from '../../utils/app-error.js';
import type {
  CategoryListQuery,
  CreateCategoryInput,
  UpdateCategoryInput,
} from './category.schemas.js';
import * as categoryService from './category.service.js';

function actor(req: Request) {
  if (!req.user) {
    throw new AppError(401, 'Authentication required', 'UNAUTHORIZED');
  }
  return req.user;
}

export async function list(req: Request, res: Response): Promise<void> {
  const result = await categoryService.listCategories(req.validatedQuery as CategoryListQuery);
  res.status(200).json(result);
}

export async function detail(req: Request, res: Response): Promise<void> {
  const category = await categoryService.getCategory(req.params.id as string);
  res.status(200).json({ data: category });
}

export async function create(req: Request, res: Response): Promise<void> {
  const category = await categoryService.createCategory(
    actor(req),
    req.body as CreateCategoryInput,
    req.ip,
  );
  res.status(201).json({ data: category });
}

export async function update(req: Request, res: Response): Promise<void> {
  const category = await categoryService.updateCategory(
    actor(req),
    req.params.id as string,
    req.body as UpdateCategoryInput,
    req.ip,
  );
  res.status(200).json({ data: category });
}

export async function activate(req: Request, res: Response): Promise<void> {
  const category = await categoryService.setCategoryActive(
    actor(req),
    req.params.id as string,
    true,
    req.ip,
  );
  res.status(200).json({ data: category });
}

export async function deactivate(req: Request, res: Response): Promise<void> {
  const category = await categoryService.setCategoryActive(
    actor(req),
    req.params.id as string,
    false,
    req.ip,
  );
  res.status(200).json({ data: category });
}

export async function remove(req: Request, res: Response): Promise<void> {
  await categoryService.deleteCategory(actor(req), req.params.id as string, req.ip);
  res.status(204).send();
}
