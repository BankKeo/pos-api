import { Router } from 'express';

import { authenticate } from '../../middleware/authenticate.js';
import { requirePermission } from '../../middleware/authorize.js';
import { validateBody, validateParams, validateQuery } from '../../middleware/validate.js';
import { idParamSchema } from '../../utils/validation.js';
import * as stockTransferController from './stock-transfer.controller.js';
import {
  createStockTransferSchema,
  stockTransferListQuerySchema,
} from './stock-transfer.schemas.js';

export const stockTransferRouter = Router();

stockTransferRouter.use(authenticate);

stockTransferRouter.get(
  '/',
  requirePermission('stock_transfers.view'),
  validateQuery(stockTransferListQuerySchema),
  stockTransferController.list,
);
stockTransferRouter.post(
  '/',
  requirePermission('inventory.transfer'),
  validateBody(createStockTransferSchema),
  stockTransferController.create,
);
stockTransferRouter.get(
  '/:id',
  requirePermission('stock_transfers.view'),
  validateParams(idParamSchema),
  stockTransferController.detail,
);
stockTransferRouter.post(
  '/:id/approve',
  requirePermission('inventory.approve'),
  validateParams(idParamSchema),
  stockTransferController.approve,
);
stockTransferRouter.post(
  '/:id/complete',
  requirePermission('inventory.transfer'),
  validateParams(idParamSchema),
  stockTransferController.complete,
);
stockTransferRouter.post(
  '/:id/cancel',
  requirePermission('inventory.transfer'),
  validateParams(idParamSchema),
  stockTransferController.cancel,
);
