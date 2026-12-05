import { Router } from 'express';

import { authenticate } from '../../middleware/authenticate.js';
import { requirePermission } from '../../middleware/authorize.js';
import { validateBody, validateParams, validateQuery } from '../../middleware/validate.js';
import { idParamSchema } from '../../utils/validation.js';
import * as cashTransactionController from './cash-transaction.controller.js';
import {
  cashTransactionListQuerySchema,
  createCashTransactionSchema,
} from './cash-transaction.schemas.js';

export const cashTransactionRouter = Router();

cashTransactionRouter.use(authenticate);

cashTransactionRouter.get(
  '/',
  requirePermission('cash_transactions.view'),
  validateQuery(cashTransactionListQuerySchema),
  cashTransactionController.list,
);
cashTransactionRouter.post(
  '/',
  requirePermission('cash_transactions.create'),
  validateBody(createCashTransactionSchema),
  cashTransactionController.create,
);
cashTransactionRouter.get(
  '/:id',
  requirePermission('cash_transactions.view'),
  validateParams(idParamSchema),
  cashTransactionController.detail,
);
