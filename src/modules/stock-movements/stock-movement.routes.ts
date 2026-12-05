import { Router } from 'express';

import { authenticate } from '../../middleware/authenticate.js';
import { requirePermission } from '../../middleware/authorize.js';
import { validateParams, validateQuery } from '../../middleware/validate.js';
import { idParamSchema } from '../../utils/validation.js';
import * as stockMovementController from './stock-movement.controller.js';
import { stockMovementListQuerySchema } from './stock-movement.schemas.js';

export const stockMovementRouter = Router();

stockMovementRouter.use(authenticate);

stockMovementRouter.get(
  '/',
  requirePermission('stock_movements.view'),
  validateQuery(stockMovementListQuerySchema),
  stockMovementController.list,
);
stockMovementRouter.get(
  '/:id',
  requirePermission('stock_movements.view'),
  validateParams(idParamSchema),
  stockMovementController.detail,
);
