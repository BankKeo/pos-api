import { Router } from 'express';

import { authenticate } from '../../middleware/authenticate.js';
import { requirePermission } from '../../middleware/authorize.js';
import { validateBody, validateParams, validateQuery } from '../../middleware/validate.js';
import { idParamSchema } from '../../utils/validation.js';
import * as refundController from './refund.controller.js';
import { createRefundSchema, refundListQuerySchema } from './refund.schemas.js';

export const refundRouter = Router();

refundRouter.use(authenticate);

refundRouter.get(
  '/',
  requirePermission('refunds.view'),
  validateQuery(refundListQuerySchema),
  refundController.list,
);
refundRouter.post(
  '/',
  requirePermission('refunds.create'),
  validateBody(createRefundSchema),
  refundController.create,
);
refundRouter.get(
  '/:id',
  requirePermission('refunds.view'),
  validateParams(idParamSchema),
  refundController.detail,
);
refundRouter.post(
  '/:id/complete',
  requirePermission('refunds.approve'),
  requirePermission('payments.refund'),
  validateParams(idParamSchema),
  refundController.complete,
);
refundRouter.post(
  '/:id/cancel',
  requirePermission('refunds.create'),
  validateParams(idParamSchema),
  refundController.cancel,
);
