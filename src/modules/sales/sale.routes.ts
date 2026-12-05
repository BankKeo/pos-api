import { Router } from 'express';

import { authenticate } from '../../middleware/authenticate.js';
import { requirePermission } from '../../middleware/authorize.js';
import { validateBody, validateParams, validateQuery } from '../../middleware/validate.js';
import { idParamSchema } from '../../utils/validation.js';
import * as saleController from './sale.controller.js';
import { createSaleSchema, saleListQuerySchema, voidSaleSchema } from './sale.schemas.js';

export const saleRouter = Router();

saleRouter.use(authenticate);

saleRouter.get(
  '/',
  requirePermission('sales.view'),
  validateQuery(saleListQuerySchema),
  saleController.list,
);
saleRouter.post(
  '/',
  requirePermission('sales.create'),
  requirePermission('sales.complete'),
  requirePermission('payments.process'),
  validateBody(createSaleSchema),
  saleController.create,
);
saleRouter.get(
  '/:id',
  requirePermission('sales.view'),
  validateParams(idParamSchema),
  saleController.detail,
);
saleRouter.post(
  '/:id/void',
  requirePermission('sales.void'),
  validateParams(idParamSchema),
  validateBody(voidSaleSchema),
  saleController.voidSale,
);
