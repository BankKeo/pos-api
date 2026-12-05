import type { Request, Response } from 'express';

import { AppError } from '../../utils/app-error.js';
import type {
  CreatePermissionInput,
  PermissionListQuery,
  UpdatePermissionInput,
} from './permission.schemas.js';
import * as permissionService from './permission.service.js';

function actor(req: Request) {
  if (!req.user) {
    throw new AppError(401, 'Authentication required', 'UNAUTHORIZED');
  }
  return req.user;
}

export async function list(req: Request, res: Response): Promise<void> {
  const result = await permissionService.listPermissions(req.validatedQuery as PermissionListQuery);
  res.status(200).json(result);
}

export async function detail(req: Request, res: Response): Promise<void> {
  const permission = await permissionService.getPermission(req.params.id as string);
  res.status(200).json({ data: permission });
}

export async function create(req: Request, res: Response): Promise<void> {
  const permission = await permissionService.createPermission(
    actor(req),
    req.body as CreatePermissionInput,
    req.ip,
  );
  res.status(201).json({ data: permission });
}

export async function update(req: Request, res: Response): Promise<void> {
  const permission = await permissionService.updatePermission(
    actor(req),
    req.params.id as string,
    req.body as UpdatePermissionInput,
    req.ip,
  );
  res.status(200).json({ data: permission });
}

export async function remove(req: Request, res: Response): Promise<void> {
  await permissionService.deletePermission(actor(req), req.params.id as string, req.ip);
  res.status(204).send();
}
