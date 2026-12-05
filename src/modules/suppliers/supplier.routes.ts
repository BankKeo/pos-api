import { Router } from 'express';

import { authenticate } from '../../middleware/authenticate.js';
import { requirePermission } from '../../middleware/authorize.js';
import { validateBody, validateParams, validateQuery } from '../../middleware/validate.js';
import { idParamSchema } from '../../utils/validation.js';
import * as supplierController from './supplier.controller.js';
import {
  createSupplierSchema,
  supplierListQuerySchema,
  updateSupplierSchema,
} from './supplier.schemas.js';

export const supplierRouter = Router();

supplierRouter.use(authenticate);

supplierRouter.get(
  '/',
  requirePermission('suppliers.view'),
  validateQuery(supplierListQuerySchema),
  supplierController.list,
);
supplierRouter.post(
  '/',
  requirePermission('suppliers.create'),
  validateBody(createSupplierSchema),
  supplierController.create,
);
supplierRouter.get(
  '/:id',
  requirePermission('suppliers.view'),
  validateParams(idParamSchema),
  supplierController.detail,
);
supplierRouter.patch(
  '/:id',
  requirePermission('suppliers.update'),
  validateParams(idParamSchema),
  validateBody(updateSupplierSchema),
  supplierController.update,
);
supplierRouter.delete(
  '/:id',
  requirePermission('suppliers.delete'),
  validateParams(idParamSchema),
  supplierController.remove,
);
supplierRouter.post(
  '/:id/activate',
  requirePermission('suppliers.update'),
  validateParams(idParamSchema),
  supplierController.activate,
);
supplierRouter.post(
  '/:id/deactivate',
  requirePermission('suppliers.update'),
  validateParams(idParamSchema),
  supplierController.deactivate,
);
