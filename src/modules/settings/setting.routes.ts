import { Router } from 'express';

import { authenticate } from '../../middleware/authenticate.js';
import { requirePermission } from '../../middleware/authorize.js';
import { validateBody, validateParams } from '../../middleware/validate.js';
import * as settingController from './setting.controller.js';
import { storeSettingParamsSchema, updateSettingsSchema } from './setting.schemas.js';

export const settingRouter = Router();

settingRouter.use(authenticate);

settingRouter.get('/', requirePermission('settings.view'), settingController.getGlobal);
settingRouter.put(
  '/',
  requirePermission('settings.manage'),
  validateBody(updateSettingsSchema),
  settingController.updateGlobal,
);

settingRouter.get(
  '/stores/:storeId',
  requirePermission('settings.view'),
  validateParams(storeSettingParamsSchema),
  settingController.getStore,
);
settingRouter.put(
  '/stores/:storeId',
  requirePermission('settings.manage'),
  validateParams(storeSettingParamsSchema),
  validateBody(updateSettingsSchema),
  settingController.updateStore,
);
