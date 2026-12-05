import { Router } from 'express';

import { authenticate } from '../../middleware/authenticate.js';
import { requirePermission } from '../../middleware/authorize.js';
import { validateBody, validateParams, validateQuery } from '../../middleware/validate.js';
import { idParamSchema } from '../../utils/validation.js';
import * as permissionController from './permission.controller.js';
import {
  createPermissionSchema,
  permissionListQuerySchema,
  updatePermissionSchema,
} from './permission.schemas.js';

export const permissionRouter = Router();

permissionRouter.use(authenticate);

permissionRouter.get(
  '/',
  requirePermission('permissions.view'),
  validateQuery(permissionListQuerySchema),
  permissionController.list,
);
permissionRouter.post(
  '/',
  requirePermission('permissions.manage'),
  validateBody(createPermissionSchema),
  permissionController.create,
);
permissionRouter.get(
  '/:id',
  requirePermission('permissions.view'),
  validateParams(idParamSchema),
  permissionController.detail,
);
permissionRouter.patch(
  '/:id',
  requirePermission('permissions.manage'),
  validateParams(idParamSchema),
  validateBody(updatePermissionSchema),
  permissionController.update,
);
permissionRouter.delete(
  '/:id',
  requirePermission('permissions.manage'),
  validateParams(idParamSchema),
  permissionController.remove,
);
