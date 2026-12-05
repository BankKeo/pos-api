import { Router } from 'express';

import { authenticate } from '../../middleware/authenticate.js';
import { requirePermission } from '../../middleware/authorize.js';
import { validateBody, validateParams, validateQuery } from '../../middleware/validate.js';
import { idParamSchema } from '../../utils/validation.js';
import * as unitController from './unit.controller.js';
import { createUnitSchema, unitListQuerySchema, updateUnitSchema } from './unit.schemas.js';

export const unitRouter = Router();

unitRouter.use(authenticate);

unitRouter.get(
  '/',
  requirePermission('units.view'),
  validateQuery(unitListQuerySchema),
  unitController.list,
);
unitRouter.post(
  '/',
  requirePermission('units.create'),
  validateBody(createUnitSchema),
  unitController.create,
);
unitRouter.get(
  '/:id',
  requirePermission('units.view'),
  validateParams(idParamSchema),
  unitController.detail,
);
unitRouter.patch(
  '/:id',
  requirePermission('units.update'),
  validateParams(idParamSchema),
  validateBody(updateUnitSchema),
  unitController.update,
);
unitRouter.delete(
  '/:id',
  requirePermission('units.delete'),
  validateParams(idParamSchema),
  unitController.remove,
);
unitRouter.post(
  '/:id/activate',
  requirePermission('units.update'),
  validateParams(idParamSchema),
  unitController.activate,
);
unitRouter.post(
  '/:id/deactivate',
  requirePermission('units.update'),
  validateParams(idParamSchema),
  unitController.deactivate,
);
