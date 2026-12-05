import { Router } from 'express';

import { authenticate } from '../../middleware/authenticate.js';
import { requirePermission } from '../../middleware/authorize.js';
import { validateBody, validateParams, validateQuery } from '../../middleware/validate.js';
import { idParamSchema } from '../../utils/validation.js';
import * as expenseCategoryController from './expense-category.controller.js';
import {
  createExpenseCategorySchema,
  expenseCategoryListQuerySchema,
  updateExpenseCategorySchema,
} from './expense-category.schemas.js';

export const expenseCategoryRouter = Router();

expenseCategoryRouter.use(authenticate);

expenseCategoryRouter.get(
  '/',
  requirePermission('expenses.view'),
  validateQuery(expenseCategoryListQuerySchema),
  expenseCategoryController.list,
);
expenseCategoryRouter.post(
  '/',
  requirePermission('expenses.create'),
  validateBody(createExpenseCategorySchema),
  expenseCategoryController.create,
);
expenseCategoryRouter.get(
  '/:id',
  requirePermission('expenses.view'),
  validateParams(idParamSchema),
  expenseCategoryController.detail,
);
expenseCategoryRouter.patch(
  '/:id',
  requirePermission('expenses.update'),
  validateParams(idParamSchema),
  validateBody(updateExpenseCategorySchema),
  expenseCategoryController.update,
);
expenseCategoryRouter.delete(
  '/:id',
  requirePermission('expenses.delete'),
  validateParams(idParamSchema),
  expenseCategoryController.remove,
);
