import { Router } from 'express';

import { authenticate } from '../../middleware/authenticate.js';
import { requirePermission } from '../../middleware/authorize.js';
import { validateBody, validateParams, validateQuery } from '../../middleware/validate.js';
import { idParamSchema } from '../../utils/validation.js';
import * as purchaseOrderController from './purchase-order.controller.js';
import {
  createPurchaseOrderSchema,
  purchaseOrderListQuerySchema,
  updatePurchaseOrderSchema,
} from './purchase-order.schemas.js';

export const purchaseOrderRouter = Router();

purchaseOrderRouter.use(authenticate);

purchaseOrderRouter.get(
  '/',
  requirePermission('purchase_orders.view'),
  validateQuery(purchaseOrderListQuerySchema),
  purchaseOrderController.list,
);
purchaseOrderRouter.post(
  '/',
  requirePermission('purchase_orders.create'),
  validateBody(createPurchaseOrderSchema),
  purchaseOrderController.create,
);
purchaseOrderRouter.get(
  '/:id',
  requirePermission('purchase_orders.view'),
  validateParams(idParamSchema),
  purchaseOrderController.detail,
);
purchaseOrderRouter.patch(
  '/:id',
  requirePermission('purchase_orders.update'),
  validateParams(idParamSchema),
  validateBody(updatePurchaseOrderSchema),
  purchaseOrderController.update,
);
purchaseOrderRouter.post(
  '/:id/approve',
  requirePermission('purchase_orders.approve'),
  validateParams(idParamSchema),
  purchaseOrderController.approve,
);
purchaseOrderRouter.post(
  '/:id/cancel',
  requirePermission('purchase_orders.cancel'),
  validateParams(idParamSchema),
  purchaseOrderController.cancel,
);
