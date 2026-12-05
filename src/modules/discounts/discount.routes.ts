import { Router } from 'express';

import { authenticate } from '../../middleware/authenticate.js';
import { requirePermission } from '../../middleware/authorize.js';
import { validateBody, validateParams, validateQuery } from '../../middleware/validate.js';
import { idParamSchema } from '../../utils/validation.js';
import * as discountController from './discount.controller.js';
import {
  createDiscountSchema,
  discountListQuerySchema,
  updateDiscountSchema,
} from './discount.schemas.js';

export const discountRouter = Router();

discountRouter.use(authenticate);

discountRouter.get(
  '/',
  requirePermission('discounts.view'),
  validateQuery(discountListQuerySchema),
  discountController.list,
);
discountRouter.post(
  '/',
  requirePermission('discounts.create'),
  validateBody(createDiscountSchema),
  discountController.create,
);
discountRouter.get(
  '/:id',
  requirePermission('discounts.view'),
  validateParams(idParamSchema),
  discountController.detail,
);
discountRouter.patch(
  '/:id',
  requirePermission('discounts.update'),
  validateParams(idParamSchema),
  validateBody(updateDiscountSchema),
  discountController.update,
);
discountRouter.post(
  '/:id/activate',
  requirePermission('discounts.update'),
  validateParams(idParamSchema),
  discountController.activate,
);
discountRouter.post(
  '/:id/deactivate',
  requirePermission('discounts.update'),
  validateParams(idParamSchema),
  discountController.deactivate,
);
