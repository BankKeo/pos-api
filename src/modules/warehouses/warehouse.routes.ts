import { Router } from 'express';

import { authenticate } from '../../middleware/authenticate.js';
import { requirePermission } from '../../middleware/authorize.js';
import { validateBody, validateParams, validateQuery } from '../../middleware/validate.js';
import { idParamSchema } from '../../utils/validation.js';
import * as warehouseController from './warehouse.controller.js';
import {
  createWarehouseSchema,
  updateWarehouseSchema,
  warehouseListQuerySchema,
} from './warehouse.schemas.js';

export const warehouseRouter = Router();

warehouseRouter.use(authenticate);

warehouseRouter.get(
  '/',
  requirePermission('warehouses.view'),
  validateQuery(warehouseListQuerySchema),
  warehouseController.list,
);
warehouseRouter.post(
  '/',
  requirePermission('warehouses.create'),
  validateBody(createWarehouseSchema),
  warehouseController.create,
);
warehouseRouter.get(
  '/:id',
  requirePermission('warehouses.view'),
  validateParams(idParamSchema),
  warehouseController.detail,
);
warehouseRouter.patch(
  '/:id',
  requirePermission('warehouses.update'),
  validateParams(idParamSchema),
  validateBody(updateWarehouseSchema),
  warehouseController.update,
);
warehouseRouter.delete(
  '/:id',
  requirePermission('warehouses.delete'),
  validateParams(idParamSchema),
  warehouseController.remove,
);
warehouseRouter.post(
  '/:id/activate',
  requirePermission('warehouses.update'),
  validateParams(idParamSchema),
  warehouseController.activate,
);
warehouseRouter.post(
  '/:id/deactivate',
  requirePermission('warehouses.update'),
  validateParams(idParamSchema),
  warehouseController.deactivate,
);
