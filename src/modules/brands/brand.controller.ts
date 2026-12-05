import type { Request, Response } from 'express';

import { AppError } from '../../utils/app-error.js';
import type { BrandListQuery, CreateBrandInput, UpdateBrandInput } from './brand.schemas.js';
import * as brandService from './brand.service.js';

function actor(req: Request) {
  if (!req.user) {
    throw new AppError(401, 'Authentication required', 'UNAUTHORIZED');
  }
  return req.user;
}

export async function list(req: Request, res: Response): Promise<void> {
  const result = await brandService.listBrands(req.validatedQuery as BrandListQuery);
  res.status(200).json(result);
}

export async function detail(req: Request, res: Response): Promise<void> {
  const brand = await brandService.getBrand(req.params.id as string);
  res.status(200).json({ data: brand });
}

export async function create(req: Request, res: Response): Promise<void> {
  const brand = await brandService.createBrand(actor(req), req.body as CreateBrandInput, req.ip);
  res.status(201).json({ data: brand });
}

export async function update(req: Request, res: Response): Promise<void> {
  const brand = await brandService.updateBrand(
    actor(req),
    req.params.id as string,
    req.body as UpdateBrandInput,
    req.ip,
  );
  res.status(200).json({ data: brand });
}

export async function activate(req: Request, res: Response): Promise<void> {
  const brand = await brandService.setBrandActive(
    actor(req),
    req.params.id as string,
    true,
    req.ip,
  );
  res.status(200).json({ data: brand });
}

export async function deactivate(req: Request, res: Response): Promise<void> {
  const brand = await brandService.setBrandActive(
    actor(req),
    req.params.id as string,
    false,
    req.ip,
  );
  res.status(200).json({ data: brand });
}

export async function remove(req: Request, res: Response): Promise<void> {
  await brandService.deleteBrand(actor(req), req.params.id as string, req.ip);
  res.status(204).send();
}
