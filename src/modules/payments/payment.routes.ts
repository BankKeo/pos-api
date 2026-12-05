import { Router } from 'express';

import { authenticate } from '../../middleware/authenticate.js';
import { requirePermission } from '../../middleware/authorize.js';
import { validateParams, validateQuery } from '../../middleware/validate.js';
import { idParamSchema } from '../../utils/validation.js';
import * as paymentController from './payment.controller.js';
import { paymentListQuerySchema } from './payment.schemas.js';

export const paymentRouter = Router();

paymentRouter.use(authenticate);

paymentRouter.get(
  '/',
  requirePermission('payments.view'),
  validateQuery(paymentListQuerySchema),
  paymentController.list,
);
paymentRouter.get(
  '/:id',
  requirePermission('payments.view'),
  validateParams(idParamSchema),
  paymentController.detail,
);
