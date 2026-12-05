import { Router } from 'express';

import { authenticate } from '../../middleware/authenticate.js';
import { requirePermission } from '../../middleware/authorize.js';
import { validateBody, validateParams, validateQuery } from '../../middleware/validate.js';
import { idParamSchema } from '../../utils/validation.js';
import * as registerController from './register.controller.js';
import {
  createRegisterSchema,
  registerListQuerySchema,
  updateRegisterSchema,
} from './register.schemas.js';

export const registerRouter = Router();

registerRouter.use(authenticate);

registerRouter.get(
  '/',
  requirePermission('registers.view'),
  validateQuery(registerListQuerySchema),
  registerController.list,
);
registerRouter.post(
  '/',
  requirePermission('registers.create'),
  validateBody(createRegisterSchema),
  registerController.create,
);
registerRouter.get(
  '/:id',
  requirePermission('registers.view'),
  validateParams(idParamSchema),
  registerController.detail,
);
registerRouter.patch(
  '/:id',
  requirePermission('registers.update'),
  validateParams(idParamSchema),
  validateBody(updateRegisterSchema),
  registerController.update,
);
registerRouter.delete(
  '/:id',
  requirePermission('registers.delete'),
  validateParams(idParamSchema),
  registerController.remove,
);
registerRouter.post(
  '/:id/activate',
  requirePermission('registers.update'),
  validateParams(idParamSchema),
  registerController.activate,
);
registerRouter.post(
  '/:id/deactivate',
  requirePermission('registers.update'),
  validateParams(idParamSchema),
  registerController.deactivate,
);
