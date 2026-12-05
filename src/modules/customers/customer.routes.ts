import { Router } from 'express';

import { authenticate } from '../../middleware/authenticate.js';
import { requirePermission } from '../../middleware/authorize.js';
import { validateBody, validateParams, validateQuery } from '../../middleware/validate.js';
import { idParamSchema } from '../../utils/validation.js';
import * as customerController from './customer.controller.js';
import {
  createCustomerSchema,
  customerListQuerySchema,
  updateCustomerSchema,
} from './customer.schemas.js';

export const customerRouter = Router();

customerRouter.use(authenticate);

customerRouter.get(
  '/',
  requirePermission('customers.view'),
  validateQuery(customerListQuerySchema),
  customerController.list,
);
customerRouter.post(
  '/',
  requirePermission('customers.create'),
  validateBody(createCustomerSchema),
  customerController.create,
);
customerRouter.get(
  '/:id',
  requirePermission('customers.view'),
  validateParams(idParamSchema),
  customerController.detail,
);
customerRouter.patch(
  '/:id',
  requirePermission('customers.update'),
  validateParams(idParamSchema),
  validateBody(updateCustomerSchema),
  customerController.update,
);
customerRouter.delete(
  '/:id',
  requirePermission('customers.delete'),
  validateParams(idParamSchema),
  customerController.remove,
);
customerRouter.post(
  '/:id/activate',
  requirePermission('customers.update'),
  validateParams(idParamSchema),
  customerController.activate,
);
customerRouter.post(
  '/:id/deactivate',
  requirePermission('customers.update'),
  validateParams(idParamSchema),
  customerController.deactivate,
);
