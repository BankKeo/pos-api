import { Router } from 'express';

import { authenticate } from '../../middleware/authenticate.js';
import { requirePermission } from '../../middleware/authorize.js';
import { validateBody, validateParams, validateQuery } from '../../middleware/validate.js';
import { idParamSchema } from '../../utils/validation.js';
import * as shiftController from './shift.controller.js';
import { closeShiftSchema, openShiftSchema, shiftListQuerySchema } from './shift.schemas.js';

export const shiftRouter = Router();

shiftRouter.use(authenticate);

shiftRouter.post(
  '/open',
  requirePermission('shifts.open'),
  validateBody(openShiftSchema),
  shiftController.open,
);
shiftRouter.get(
  '/',
  requirePermission('shifts.view'),
  validateQuery(shiftListQuerySchema),
  shiftController.list,
);
shiftRouter.get('/current', requirePermission('shifts.view'), shiftController.current);
shiftRouter.get(
  '/:id',
  requirePermission('shifts.view'),
  validateParams(idParamSchema),
  shiftController.detail,
);
shiftRouter.post(
  '/:id/close',
  requirePermission('shifts.close'),
  validateParams(idParamSchema),
  validateBody(closeShiftSchema),
  shiftController.close,
);
