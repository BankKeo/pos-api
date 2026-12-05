import type { Request, Response } from 'express';

import { AppError } from '../../utils/app-error.js';
import type {
  CreatePurchaseOrderInput,
  PurchaseOrderListQuery,
  UpdatePurchaseOrderInput,
} from './purchase-order.schemas.js';
import * as purchaseOrderService from './purchase-order.service.js';

function actor(req: Request) {
  if (!req.user) {
    throw new AppError(401, 'Authentication required', 'UNAUTHORIZED');
  }
  return req.user;
}

export async function list(req: Request, res: Response): Promise<void> {
  const result = await purchaseOrderService.listPurchaseOrders(
    actor(req),
    req.validatedQuery as PurchaseOrderListQuery,
  );
  res.status(200).json(result);
}

export async function detail(req: Request, res: Response): Promise<void> {
  const order = await purchaseOrderService.getPurchaseOrder(actor(req), req.params.id as string);
  res.status(200).json({ data: order });
}

export async function create(req: Request, res: Response): Promise<void> {
  const order = await purchaseOrderService.createPurchaseOrder(
    actor(req),
    req.body as CreatePurchaseOrderInput,
    req.ip,
  );
  res.status(201).json({ data: order });
}

export async function update(req: Request, res: Response): Promise<void> {
  const order = await purchaseOrderService.updatePurchaseOrder(
    actor(req),
    req.params.id as string,
    req.body as UpdatePurchaseOrderInput,
    req.ip,
  );
  res.status(200).json({ data: order });
}

export async function approve(req: Request, res: Response): Promise<void> {
  const order = await purchaseOrderService.approvePurchaseOrder(
    actor(req),
    req.params.id as string,
    req.ip,
  );
  res.status(200).json({ data: order });
}

export async function cancel(req: Request, res: Response): Promise<void> {
  const order = await purchaseOrderService.cancelPurchaseOrder(
    actor(req),
    req.params.id as string,
    req.ip,
  );
  res.status(200).json({ data: order });
}
