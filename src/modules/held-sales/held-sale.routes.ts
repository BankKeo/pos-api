import { Router } from 'express';

import { authenticate } from '../../middleware/authenticate.js';
import { requirePermission } from '../../middleware/authorize.js';
import { validateBody, validateParams, validateQuery } from '../../middleware/validate.js';
import { idParamSchema } from '../../utils/validation.js';
import * as heldSaleController from './held-sale.controller.js';
import {
  createHeldSaleSchema,
  heldSaleListQuerySchema,
  updateHeldSaleSchema,
} from './held-sale.schemas.js';

export const heldSaleRouter = Router();

heldSaleRouter.use(authenticate);

heldSaleRouter.get(
  '/',
  requirePermission('sales.view'),
  validateQuery(heldSaleListQuerySchema),
  heldSaleController.list,
);
heldSaleRouter.post(
  '/',
  requirePermission('sales.create'),
  validateBody(createHeldSaleSchema),
  heldSaleController.create,
);
heldSaleRouter.get(
  '/:id',
  requirePermission('sales.view'),
  validateParams(idParamSchema),
  heldSaleController.detail,
);
heldSaleRouter.patch(
  '/:id',
  requirePermission('sales.create'),
  validateParams(idParamSchema),
  validateBody(updateHeldSaleSchema),
  heldSaleController.update,
);
heldSaleRouter.post(
  '/:id/resume',
  requirePermission('sales.create'),
  validateParams(idParamSchema),
  heldSaleController.resume,
);
heldSaleRouter.post(
  '/:id/cancel',
  requirePermission('sales.create'),
  validateParams(idParamSchema),
  heldSaleController.cancel,
);
