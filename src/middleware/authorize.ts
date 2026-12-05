import type { RequestHandler } from 'express';

import { hasPermission } from '../utils/access.js';
import { AppError } from '../utils/app-error.js';

export function authorize(...allowedRoles: string[]): RequestHandler {
  return (req, _res, next) => {
    if (!req.user) {
      next(new AppError(401, 'Authentication required', 'UNAUTHORIZED'));
      return;
    }

    if (!req.user.isSuperAdmin && !req.user.roles.some((role) => allowedRoles.includes(role))) {
      next(new AppError(403, 'You do not have permission to perform this action', 'FORBIDDEN'));
      return;
    }

    next();
  };
}

export function requirePermission(...permissionCodes: string[]): RequestHandler {
  return (req, _res, next) => {
    if (!req.user) {
      next(new AppError(401, 'Authentication required', 'UNAUTHORIZED'));
      return;
    }

    const allowed = permissionCodes.some((code) => hasPermission(req.user!, code));

    if (!allowed) {
      next(new AppError(403, 'You do not have permission to perform this action', 'FORBIDDEN'));
      return;
    }

    next();
  };
}
