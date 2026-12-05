import type { Request, Response } from 'express';

import { AppError } from '../../utils/app-error.js';
import type {
  CreateHeldSaleInput,
  HeldSaleListQuery,
  UpdateHeldSaleInput,
} from './held-sale.schemas.js';
import * as heldSaleService from './held-sale.service.js';

function actor(req: Request) {
  if (!req.user) {
    throw new AppError(401, 'Authentication required', 'UNAUTHORIZED');
  }
  return req.user;
}

export async function list(req: Request, res: Response): Promise<void> {
  const result = await heldSaleService.listHeldSales(
    actor(req),
    req.validatedQuery as HeldSaleListQuery,
  );
  res.status(200).json(result);
}

export async function detail(req: Request, res: Response): Promise<void> {
  const held = await heldSaleService.getHeldSale(actor(req), req.params.id as string);
  res.status(200).json({ data: held });
}

export async function create(req: Request, res: Response): Promise<void> {
  const held = await heldSaleService.createHeldSale(
    actor(req),
    req.body as CreateHeldSaleInput,
    req.ip,
  );
  res.status(201).json({ data: held });
}

export async function update(req: Request, res: Response): Promise<void> {
  const held = await heldSaleService.updateHeldSale(
    actor(req),
    req.params.id as string,
    req.body as UpdateHeldSaleInput,
    req.ip,
  );
  res.status(200).json({ data: held });
}

export async function resume(req: Request, res: Response): Promise<void> {
  const held = await heldSaleService.resumeHeldSale(actor(req), req.params.id as string, req.ip);
  res.status(200).json({ data: held });
}

export async function cancel(req: Request, res: Response): Promise<void> {
  const held = await heldSaleService.cancelHeldSale(actor(req), req.params.id as string, req.ip);
  res.status(200).json({ data: held });
}
