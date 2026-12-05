import { Router } from 'express';

import { authenticate } from '../../middleware/authenticate.js';
import { requirePermission } from '../../middleware/authorize.js';
import { validateBody, validateParams, validateQuery } from '../../middleware/validate.js';
import { idParamSchema } from '../../utils/validation.js';
import * as stockAdjustmentController from './stock-adjustment.controller.js';
import {
  createStockAdjustmentSchema,
  stockAdjustmentListQuerySchema,
  updateStockAdjustmentSchema,
} from './stock-adjustment.schemas.js';

export const stockAdjustmentRouter = Router();

stockAdjustmentRouter.use(authenticate);

stockAdjustmentRouter.get(
  '/',
  requirePermission('inventory.view'),
  validateQuery(stockAdjustmentListQuerySchema),
  stockAdjustmentController.list,
);
stockAdjustmentRouter.post(
  '/',
  requirePermission('inventory.adjust'),
  validateBody(createStockAdjustmentSchema),
  stockAdjustmentController.create,
);
stockAdjustmentRouter.get(
  '/:id',
  requirePermission('inventory.view'),
  validateParams(idParamSchema),
  stockAdjustmentController.detail,
);
stockAdjustmentRouter.patch(
  '/:id',
  requirePermission('inventory.adjust'),
  validateParams(idParamSchema),
  validateBody(updateStockAdjustmentSchema),
  stockAdjustmentController.update,
);
stockAdjustmentRouter.post(
  '/:id/approve',
  requirePermission('inventory.approve'),
  validateParams(idParamSchema),
  stockAdjustmentController.approve,
);
stockAdjustmentRouter.post(
  '/:id/cancel',
  requirePermission('inventory.adjust'),
  validateParams(idParamSchema),
  stockAdjustmentController.cancel,
);
