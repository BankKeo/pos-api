import { Router } from 'express';

import { authenticate } from '../../middleware/authenticate.js';
import { requirePermission } from '../../middleware/authorize.js';
import { validateBody, validateParams, validateQuery } from '../../middleware/validate.js';
import { idParamSchema } from '../../utils/validation.js';
import * as expenseController from './expense.controller.js';
import {
  createExpenseSchema,
  expenseListQuerySchema,
  updateExpenseSchema,
} from './expense.schemas.js';

export const expenseRouter = Router();

expenseRouter.use(authenticate);

expenseRouter.get(
  '/',
  requirePermission('expenses.view'),
  validateQuery(expenseListQuerySchema),
  expenseController.list,
);
expenseRouter.post(
  '/',
  requirePermission('expenses.create'),
  validateBody(createExpenseSchema),
  expenseController.create,
);
expenseRouter.get(
  '/:id',
  requirePermission('expenses.view'),
  validateParams(idParamSchema),
  expenseController.detail,
);
expenseRouter.patch(
  '/:id',
  requirePermission('expenses.update'),
  validateParams(idParamSchema),
  validateBody(updateExpenseSchema),
  expenseController.update,
);
expenseRouter.delete(
  '/:id',
  requirePermission('expenses.delete'),
  validateParams(idParamSchema),
  expenseController.remove,
);
