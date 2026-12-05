import type { Request, Response } from 'express';

import { AppError } from '../../utils/app-error.js';
import type {
  CreateDiscountInput,
  DiscountListQuery,
  UpdateDiscountInput,
} from './discount.schemas.js';
import * as discountService from './discount.service.js';

function actor(req: Request) {
  if (!req.user) {
    throw new AppError(401, 'Authentication required', 'UNAUTHORIZED');
  }
  return req.user;
}

export async function list(req: Request, res: Response): Promise<void> {
  const result = await discountService.listDiscounts(
    actor(req),
    req.validatedQuery as DiscountListQuery,
  );
  res.status(200).json(result);
}

export async function detail(req: Request, res: Response): Promise<void> {
  const discount = await discountService.getDiscount(req.params.id as string);
  res.status(200).json({ data: discount });
}

export async function create(req: Request, res: Response): Promise<void> {
  const discount = await discountService.createDiscount(
    actor(req),
    req.body as CreateDiscountInput,
    req.ip,
  );
  res.status(201).json({ data: discount });
}

export async function update(req: Request, res: Response): Promise<void> {
  const discount = await discountService.updateDiscount(
    actor(req),
    req.params.id as string,
    req.body as UpdateDiscountInput,
    req.ip,
  );
  res.status(200).json({ data: discount });
}

export async function activate(req: Request, res: Response): Promise<void> {
  const discount = await discountService.setDiscountActive(
    actor(req),
    req.params.id as string,
    true,
    req.ip,
  );
  res.status(200).json({ data: discount });
}

export async function deactivate(req: Request, res: Response): Promise<void> {
  const discount = await discountService.setDiscountActive(
    actor(req),
    req.params.id as string,
    false,
    req.ip,
  );
  res.status(200).json({ data: discount });
}
