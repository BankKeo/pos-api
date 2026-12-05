import { Router } from 'express';

import { authenticate } from '../../middleware/authenticate.js';
import { requirePermission } from '../../middleware/authorize.js';
import { validateBody, validateParams, validateQuery } from '../../middleware/validate.js';
import { idParamSchema } from '../../utils/validation.js';
import * as taxController from './tax.controller.js';
import { createTaxSchema, taxListQuerySchema, updateTaxSchema } from './tax.schemas.js';

export const taxRouter = Router();

taxRouter.use(authenticate);

taxRouter.get(
  '/',
  requirePermission('taxes.view'),
  validateQuery(taxListQuerySchema),
  taxController.list,
);
taxRouter.post(
  '/',
  requirePermission('taxes.create'),
  validateBody(createTaxSchema),
  taxController.create,
);
taxRouter.get(
  '/:id',
  requirePermission('taxes.view'),
  validateParams(idParamSchema),
  taxController.detail,
);
taxRouter.patch(
  '/:id',
  requirePermission('taxes.update'),
  validateParams(idParamSchema),
  validateBody(updateTaxSchema),
  taxController.update,
);
taxRouter.delete(
  '/:id',
  requirePermission('taxes.delete'),
  validateParams(idParamSchema),
  taxController.remove,
);
taxRouter.post(
  '/:id/activate',
  requirePermission('taxes.update'),
  validateParams(idParamSchema),
  taxController.activate,
);
taxRouter.post(
  '/:id/deactivate',
  requirePermission('taxes.update'),
  validateParams(idParamSchema),
  taxController.deactivate,
);
