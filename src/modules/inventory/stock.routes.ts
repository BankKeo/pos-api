import { Router } from 'express';

import { authenticate } from '../../middleware/authenticate.js';
import { requirePermission } from '../../middleware/authorize.js';
import { validateParams, validateQuery } from '../../middleware/validate.js';
import {
  stockListQuerySchema,
  stockProductParamSchema,
  stockWarehouseParamSchema,
} from './stock.schemas.js';
import * as stockController from './stock.controller.js';

export const stockRouter = Router();

stockRouter.use(authenticate);

stockRouter.get(
  '/',
  requirePermission('inventory.view'),
  validateQuery(stockListQuerySchema),
  stockController.list,
);
stockRouter.get(
  '/low-stock',
  requirePermission('inventory.view'),
  validateQuery(stockListQuerySchema),
  stockController.lowStock,
);
stockRouter.get(
  '/warehouse/:warehouseId',
  requirePermission('inventory.view'),
  validateParams(stockWarehouseParamSchema),
  validateQuery(stockListQuerySchema),
  stockController.byWarehouse,
);
stockRouter.get(
  '/:productId',
  requirePermission('inventory.view'),
  validateParams(stockProductParamSchema),
  stockController.byProduct,
);
