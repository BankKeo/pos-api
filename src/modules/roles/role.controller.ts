import type { Request, Response } from 'express';

import { AppError } from '../../utils/app-error.js';
import type { CreateRoleInput, RoleListQuery, UpdateRoleInput } from './role.schemas.js';
import * as roleService from './role.service.js';

function actor(req: Request) {
  if (!req.user) {
    throw new AppError(401, 'Authentication required', 'UNAUTHORIZED');
  }
  return req.user;
}

export async function list(req: Request, res: Response): Promise<void> {
  const result = await roleService.listRoles(req.validatedQuery as RoleListQuery);
  res.status(200).json(result);
}

export async function detail(req: Request, res: Response): Promise<void> {
  const role = await roleService.getRole(req.params.id as string);
  res.status(200).json({ data: role });
}

export async function create(req: Request, res: Response): Promise<void> {
  const role = await roleService.createRole(actor(req), req.body as CreateRoleInput, req.ip);
  res.status(201).json({ data: role });
}

export async function update(req: Request, res: Response): Promise<void> {
  const role = await roleService.updateRole(
    actor(req),
    req.params.id as string,
    req.body as UpdateRoleInput,
    req.ip,
  );
  res.status(200).json({ data: role });
}

export async function remove(req: Request, res: Response): Promise<void> {
  await roleService.deleteRole(actor(req), req.params.id as string, req.ip);
  res.status(204).send();
}

export async function setPermissions(req: Request, res: Response): Promise<void> {
  const { permissionIds } = req.body as { permissionIds: string[] };
  const role = await roleService.setRolePermissions(
    actor(req),
    req.params.id as string,
    permissionIds,
    req.ip,
  );
  res.status(200).json({ data: role });
}
