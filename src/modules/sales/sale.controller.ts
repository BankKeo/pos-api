import type { Request, Response } from 'express';

import { AppError } from '../../utils/app-error.js';
import type { CreateSaleInput, SaleListQuery, VoidSaleInput } from './sale.schemas.js';
import * as saleService from './sale.service.js';

function actor(req: Request) {
  if (!req.user) {
    throw new AppError(401, 'Authentication required', 'UNAUTHORIZED');
  }
  return req.user;
}

export async function list(req: Request, res: Response): Promise<void> {
  const result = await saleService.listSales(actor(req), req.validatedQuery as SaleListQuery);
  res.status(200).json(result);
}

export async function detail(req: Request, res: Response): Promise<void> {
  const sale = await saleService.getSale(actor(req), req.params.id as string);
  res.status(200).json({ data: sale });
}

export async function create(req: Request, res: Response): Promise<void> {
  const result = await saleService.createSale(actor(req), req.body as CreateSaleInput, req.ip);
  res.status(result.created ? 201 : 200).json({ data: result.sale });
}

export async function voidSale(req: Request, res: Response): Promise<void> {
  const sale = await saleService.voidSale(
    actor(req),
    req.params.id as string,
    req.body as VoidSaleInput,
    req.ip,
  );
  res.status(200).json({ data: sale });
}
