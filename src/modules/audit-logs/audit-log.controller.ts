import type { Request, Response } from 'express';

import { AppError } from '../../utils/app-error.js';
import type { AuditLogListQuery } from './audit-log.schemas.js';
import * as auditLogService from './audit-log.service.js';

export async function list(req: Request, res: Response): Promise<void> {
  if (!req.user) {
    throw new AppError(401, 'Authentication required', 'UNAUTHORIZED');
  }

  const result = await auditLogService.listAuditLogs(
    req.user,
    req.validatedQuery as AuditLogListQuery,
  );

  res.status(200).json(result);
}
