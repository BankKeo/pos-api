import { Router } from 'express';

import { authenticate } from '../../middleware/authenticate.js';
import { requirePermission } from '../../middleware/authorize.js';
import { validateBody, validateParams, validateQuery } from '../../middleware/validate.js';
import { idParamSchema } from '../../utils/validation.js';
import * as roleController from './role.controller.js';
import {
  assignPermissionsSchema,
  createRoleSchema,
  roleListQuerySchema,
  updateRoleSchema,
} from './role.schemas.js';

export const roleRouter = Router();

roleRouter.use(authenticate);

roleRouter.get(
  '/',
  requirePermission('roles.view'),
  validateQuery(roleListQuerySchema),
  roleController.list,
);
roleRouter.post(
  '/',
  requirePermission('roles.manage'),
  validateBody(createRoleSchema),
  roleController.create,
);
roleRouter.get(
  '/:id',
  requirePermission('roles.view'),
  validateParams(idParamSchema),
  roleController.detail,
);
roleRouter.patch(
  '/:id',
  requirePermission('roles.manage'),
  validateParams(idParamSchema),
  validateBody(updateRoleSchema),
  roleController.update,
);
roleRouter.delete(
  '/:id',
  requirePermission('roles.manage'),
  validateParams(idParamSchema),
  roleController.remove,
);
roleRouter.put(
  '/:id/permissions',
  requirePermission('roles.manage'),
  validateParams(idParamSchema),
  validateBody(assignPermissionsSchema),
  roleController.setPermissions,
);
