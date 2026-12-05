import { Router } from 'express';

import { authenticate } from '../../middleware/authenticate.js';
import { requirePermission } from '../../middleware/authorize.js';
import { validateBody, validateParams, validateQuery } from '../../middleware/validate.js';
import { idParamSchema } from '../../utils/validation.js';
import * as categoryController from './category.controller.js';
import {
  categoryListQuerySchema,
  createCategorySchema,
  updateCategorySchema,
} from './category.schemas.js';

export const categoryRouter = Router();

categoryRouter.use(authenticate);

categoryRouter.get(
  '/',
  requirePermission('categories.view'),
  validateQuery(categoryListQuerySchema),
  categoryController.list,
);
categoryRouter.post(
  '/',
  requirePermission('categories.create'),
  validateBody(createCategorySchema),
  categoryController.create,
);
categoryRouter.get(
  '/:id',
  requirePermission('categories.view'),
  validateParams(idParamSchema),
  categoryController.detail,
);
categoryRouter.patch(
  '/:id',
  requirePermission('categories.update'),
  validateParams(idParamSchema),
  validateBody(updateCategorySchema),
  categoryController.update,
);
categoryRouter.delete(
  '/:id',
  requirePermission('categories.delete'),
  validateParams(idParamSchema),
  categoryController.remove,
);
categoryRouter.post(
  '/:id/activate',
  requirePermission('categories.update'),
  validateParams(idParamSchema),
  categoryController.activate,
);
categoryRouter.post(
  '/:id/deactivate',
  requirePermission('categories.update'),
  validateParams(idParamSchema),
  categoryController.deactivate,
);
