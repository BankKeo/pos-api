import { Router } from 'express';

import { authenticate } from '../../middleware/authenticate.js';
import { requirePermission } from '../../middleware/authorize.js';
import { validateBody, validateParams, validateQuery } from '../../middleware/validate.js';
import { idParamSchema } from '../../utils/validation.js';
import * as userController from './user.controller.js';
import {
  createUserSchema,
  resetUserPasswordSchema,
  updateUserSchema,
  userListQuerySchema,
} from './user.schemas.js';

export const userRouter = Router();

userRouter.use(authenticate);

userRouter.get(
  '/',
  requirePermission('users.view'),
  validateQuery(userListQuerySchema),
  userController.list,
);
userRouter.post(
  '/',
  requirePermission('users.create'),
  validateBody(createUserSchema),
  userController.create,
);
userRouter.get(
  '/:id',
  requirePermission('users.view'),
  validateParams(idParamSchema),
  userController.detail,
);
userRouter.patch(
  '/:id',
  requirePermission('users.update'),
  validateParams(idParamSchema),
  validateBody(updateUserSchema),
  userController.update,
);
userRouter.delete(
  '/:id',
  requirePermission('users.delete'),
  validateParams(idParamSchema),
  userController.remove,
);
userRouter.post(
  '/:id/activate',
  requirePermission('users.update'),
  validateParams(idParamSchema),
  userController.activate,
);
userRouter.post(
  '/:id/deactivate',
  requirePermission('users.update'),
  validateParams(idParamSchema),
  userController.deactivate,
);
userRouter.patch(
  '/:id/password',
  requirePermission('users.update'),
  validateParams(idParamSchema),
  validateBody(resetUserPasswordSchema),
  userController.resetPassword,
);
