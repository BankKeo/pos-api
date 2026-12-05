import { Router } from 'express';

import { authenticate } from '../../middleware/authenticate.js';
import { requirePermission } from '../../middleware/authorize.js';
import { validateParams, validateQuery } from '../../middleware/validate.js';
import * as receiptController from './receipt.controller.js';
import { receiptParamSchema, receiptQuerySchema } from './receipt.schemas.js';

export const receiptRouter = Router();

receiptRouter.use(authenticate);

receiptRouter.get(
  '/:saleId',
  requirePermission('receipts.view'),
  validateParams(receiptParamSchema),
  validateQuery(receiptQuerySchema),
  receiptController.get,
);
