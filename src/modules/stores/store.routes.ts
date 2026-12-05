import { Router } from 'express';

import { authenticate } from '../../middleware/authenticate.js';
import { requirePermission } from '../../middleware/authorize.js';
import { validateBody, validateParams, validateQuery } from '../../middleware/validate.js';
import { idParamSchema } from '../../utils/validation.js';
import * as storeController from './store.controller.js';
import { createStoreSchema, storeListQuerySchema, updateStoreSchema } from './store.schemas.js';

export const storeRouter = Router();

storeRouter.use(authenticate);

storeRouter.get(
  '/',
  requirePermission('stores.view'),
  validateQuery(storeListQuerySchema),
  storeController.list,
);
storeRouter.post(
  '/',
  requirePermission('stores.manage'),
  validateBody(createStoreSchema),
  storeController.create,
);
storeRouter.get(
  '/:id',
  requirePermission('stores.view'),
  validateParams(idParamSchema),
  storeController.detail,
);
storeRouter.patch(
  '/:id',
  requirePermission('stores.manage'),
  validateParams(idParamSchema),
  validateBody(updateStoreSchema),
  storeController.update,
);
storeRouter.delete(
  '/:id',
  requirePermission('stores.manage'),
  validateParams(idParamSchema),
  storeController.remove,
);
storeRouter.post(
  '/:id/activate',
  requirePermission('stores.manage'),
  validateParams(idParamSchema),
  storeController.activate,
);
storeRouter.post(
  '/:id/deactivate',
  requirePermission('stores.manage'),
  validateParams(idParamSchema),
  storeController.deactivate,
);
