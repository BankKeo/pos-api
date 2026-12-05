import { Router } from 'express';

import { authenticate } from '../../middleware/authenticate.js';
import { requirePermission } from '../../middleware/authorize.js';
import { validateBody, validateParams, validateQuery } from '../../middleware/validate.js';
import { idParamSchema } from '../../utils/validation.js';
import * as stockCountController from './stock-count.controller.js';
import {
  createStockCountSchema,
  stockCountListQuerySchema,
  updateStockCountSchema,
} from './stock-count.schemas.js';

export const stockCountRouter = Router();

stockCountRouter.use(authenticate);

stockCountRouter.get(
  '/',
  requirePermission('stock_counts.view'),
  validateQuery(stockCountListQuerySchema),
  stockCountController.list,
);
stockCountRouter.post(
  '/',
  requirePermission('inventory.count'),
  validateBody(createStockCountSchema),
  stockCountController.create,
);
stockCountRouter.get(
  '/:id',
  requirePermission('stock_counts.view'),
  validateParams(idParamSchema),
  stockCountController.detail,
);
stockCountRouter.patch(
  '/:id',
  requirePermission('inventory.count'),
  validateParams(idParamSchema),
  validateBody(updateStockCountSchema),
  stockCountController.update,
);
stockCountRouter.post(
  '/:id/approve',
  requirePermission('inventory.approve'),
  validateParams(idParamSchema),
  stockCountController.approve,
);
stockCountRouter.post(
  '/:id/cancel',
  requirePermission('inventory.count'),
  validateParams(idParamSchema),
  stockCountController.cancel,
);
