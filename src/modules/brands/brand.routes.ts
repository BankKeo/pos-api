import { Router } from 'express';

import { authenticate } from '../../middleware/authenticate.js';
import { requirePermission } from '../../middleware/authorize.js';
import { validateBody, validateParams, validateQuery } from '../../middleware/validate.js';
import { idParamSchema } from '../../utils/validation.js';
import * as brandController from './brand.controller.js';
import { brandListQuerySchema, createBrandSchema, updateBrandSchema } from './brand.schemas.js';

export const brandRouter = Router();

brandRouter.use(authenticate);

brandRouter.get(
  '/',
  requirePermission('brands.view'),
  validateQuery(brandListQuerySchema),
  brandController.list,
);
brandRouter.post(
  '/',
  requirePermission('brands.create'),
  validateBody(createBrandSchema),
  brandController.create,
);
brandRouter.get(
  '/:id',
  requirePermission('brands.view'),
  validateParams(idParamSchema),
  brandController.detail,
);
brandRouter.patch(
  '/:id',
  requirePermission('brands.update'),
  validateParams(idParamSchema),
  validateBody(updateBrandSchema),
  brandController.update,
);
brandRouter.delete(
  '/:id',
  requirePermission('brands.delete'),
  validateParams(idParamSchema),
  brandController.remove,
);
brandRouter.post(
  '/:id/activate',
  requirePermission('brands.update'),
  validateParams(idParamSchema),
  brandController.activate,
);
brandRouter.post(
  '/:id/deactivate',
  requirePermission('brands.update'),
  validateParams(idParamSchema),
  brandController.deactivate,
);
