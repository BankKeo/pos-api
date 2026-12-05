import { prisma } from '../../config/prisma.js';
import type { Prisma } from '../../generated/prisma/client.js';
import type { AuthUser } from '../../types/auth.js';
import { AppError } from '../../utils/app-error.js';
import { recordAudit } from '../../utils/audit.js';
import { paginatedResponse, paginationArgs } from '../../utils/pagination.js';
import type {
  CreatePermissionInput,
  PermissionListQuery,
  UpdatePermissionInput,
} from './permission.schemas.js';

const permissionDetail = {
  _count: { select: { roles: true } },
} satisfies Prisma.PermissionInclude;

export async function listPermissions(query: PermissionListQuery) {
  const where: Prisma.PermissionWhereInput = {
    ...(query.module ? { module: query.module } : {}),
    ...(query.search
      ? {
          OR: [
            { name: { contains: query.search, mode: 'insensitive' } },
            { code: { contains: query.search, mode: 'insensitive' } },
            { module: { contains: query.search, mode: 'insensitive' } },
            { description: { contains: query.search, mode: 'insensitive' } },
          ],
        }
      : {}),
  };

  const [data, total] = await Promise.all([
    prisma.permission.findMany({
      where,
      include: permissionDetail,
      orderBy: {
        [query.sortBy]: query.sortOrder,
      } as Prisma.PermissionOrderByWithRelationInput,
      ...paginationArgs(query),
    }),
    prisma.permission.count({ where }),
  ]);

  return paginatedResponse(data, total, query);
}

export async function getPermission(id: string) {
  const permission = await prisma.permission.findUnique({
    where: { id },
    include: permissionDetail,
  });

  if (!permission) {
    throw new AppError(404, 'Permission not found', 'NOT_FOUND');
  }

  return permission;
}

export async function createPermission(
  actor: AuthUser,
  input: CreatePermissionInput,
  ipAddress?: string,
) {
  const permission = await prisma.permission.create({ data: input, include: permissionDetail });

  await recordAudit({
    actorId: actor.id,
    action: 'create',
    module: 'permissions',
    entityType: 'Permission',
    entityId: permission.id,
    details: { code: permission.code },
    ipAddress,
  });

  return permission;
}

export async function updatePermission(
  actor: AuthUser,
  id: string,
  input: UpdatePermissionInput,
  ipAddress?: string,
) {
  const existing = await prisma.permission.findUnique({ where: { id } });

  if (!existing) {
    throw new AppError(404, 'Permission not found', 'NOT_FOUND');
  }

  const permission = await prisma.permission.update({
    where: { id },
    data: input,
    include: permissionDetail,
  });

  await recordAudit({
    actorId: actor.id,
    action: 'update',
    module: 'permissions',
    entityType: 'Permission',
    entityId: permission.id,
    details: { fields: Object.keys(input) },
    ipAddress,
  });

  return permission;
}

export async function deletePermission(actor: AuthUser, id: string, ipAddress?: string) {
  const permission = await prisma.permission.findUnique({
    where: { id },
    include: { _count: { select: { roles: true } } },
  });

  if (!permission) {
    throw new AppError(404, 'Permission not found', 'NOT_FOUND');
  }

  if (permission._count.roles > 0) {
    throw new AppError(
      409,
      'Permission is assigned to roles and cannot be deleted',
      'PERMISSION_IN_USE',
    );
  }

  await prisma.permission.delete({ where: { id } });

  await recordAudit({
    actorId: actor.id,
    action: 'delete',
    module: 'permissions',
    entityType: 'Permission',
    entityId: id,
    details: { code: permission.code },
    ipAddress,
  });
}
