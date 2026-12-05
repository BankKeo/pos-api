import type { Request, Response } from 'express';

import { AppError } from '../../utils/app-error.js';
import type {
  CreateProductInput,
  ProductListQuery,
  UpdateProductInput,
} from './product.schemas.js';
import * as productService from './product.service.js';

function actor(req: Request) {
  if (!req.user) {
    throw new AppError(401, 'Authentication required', 'UNAUTHORIZED');
  }
  return req.user;
}

export async function list(req: Request, res: Response): Promise<void> {
  const result = await productService.listProducts(req.validatedQuery as ProductListQuery);
  res.status(200).json(result);
}

export async function detail(req: Request, res: Response): Promise<void> {
  const product = await productService.getProduct(req.params.id as string);
  res.status(200).json({ data: product });
}

export async function create(req: Request, res: Response): Promise<void> {
  const product = await productService.createProduct(
    actor(req),
    req.body as CreateProductInput,
    req.ip,
  );
  res.status(201).json({ data: product });
}

export async function update(req: Request, res: Response): Promise<void> {
  const product = await productService.updateProduct(
    actor(req),
    req.params.id as string,
    req.body as UpdateProductInput,
    req.ip,
  );
  res.status(200).json({ data: product });
}

export async function activate(req: Request, res: Response): Promise<void> {
  const product = await productService.setProductActive(
    actor(req),
    req.params.id as string,
    true,
    req.ip,
  );
  res.status(200).json({ data: product });
}

export async function deactivate(req: Request, res: Response): Promise<void> {
  const product = await productService.setProductActive(
    actor(req),
    req.params.id as string,
    false,
    req.ip,
  );
  res.status(200).json({ data: product });
}

export async function remove(req: Request, res: Response): Promise<void> {
  await productService.deleteProduct(actor(req), req.params.id as string, req.ip);
  res.status(204).send();
}
