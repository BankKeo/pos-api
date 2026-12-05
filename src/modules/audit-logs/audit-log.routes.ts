import { Router } from 'express';

import { authenticate } from '../../middleware/authenticate.js';
import { requirePermission } from '../../middleware/authorize.js';
import { validateQuery } from '../../middleware/validate.js';
import * as auditLogController from './audit-log.controller.js';
import { auditLogListQuerySchema } from './audit-log.schemas.js';

export const auditLogRouter = Router();

auditLogRouter.use(authenticate);

auditLogRouter.get(
  '/',
  requirePermission('audit.view'),
  validateQuery(auditLogListQuerySchema),
  auditLogController.list,
);
