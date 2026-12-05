import { prisma } from '../../config/prisma.js';
import type { Prisma } from '../../generated/prisma/client.js';
import type { AuthUser } from '../../types/auth.js';
import { assertCanGrantPermissions } from '../../utils/access.js';
import { AppError } from '../../utils/app-error.js';
import { recordAudit } from '../../utils/audit.js';
import { paginatedResponse, paginationArgs } from '../../utils/pagination.js';
import type { CreateRoleInput, RoleListQuery, UpdateRoleInput } from './role.schemas.js';

const roleDetail = {
  permissions: { select: { permission: true } },
  _count: { select: { users: true } },
} satisfies Prisma.RoleInclude;

function toRoleResponse(role: Prisma.RoleGetPayload<{ include: typeof roleDetail }>) {
  return {
    ...role,
    permissions: role.permissions.map(({ permission }) => permission),
  };
}

export async function listRoles(query: RoleListQuery) {
  const where: Prisma.RoleWhereInput = {
    ...(query.isSystem === undefined ? {} : { isSystem: query.isSystem }),
    ...(query.search
      ? {
          OR: [
            { name: { contains: query.search, mode: 'insensitive' } },
            { code: { contains: query.search, mode: 'insensitive' } },
            { description: { contains: query.search, mode: 'insensitive' } },
          ],
        }
      : {}),
  };

  const [roles, total] = await Promise.all([
    prisma.role.findMany({
      where,
      include: roleDetail,
      orderBy: { [query.sortBy]: query.sortOrder } as Prisma.RoleOrderByWithRelationInput,
      ...paginationArgs(query),
    }),
    prisma.role.count({ where }),
  ]);

  return paginatedResponse(roles.map(toRoleResponse), total, query);
}

export async function getRole(id: string) {
  const role = await prisma.role.findUnique({ where: { id }, include: roleDetail });

  if (!role) {
    throw new AppError(404, 'Role not found', 'NOT_FOUND');
  }

  return toRoleResponse(role);
}

export async function createRole(actor: AuthUser, input: CreateRoleInput, ipAddress?: string) {
  const role = await prisma.role.create({ data: input, include: roleDetail });

  await recordAudit({
    actorId: actor.id,
    action: 'create',
    module: 'roles',
    entityType: 'Role',
    entityId: role.id,
    details: { code: role.code },
    ipAddress,
  });

  return toRoleResponse(role);
}

export async function updateRole(
  actor: AuthUser,
  id: string,
  input: UpdateRoleInput,
  ipAddress?: string,
) {
  const existing = await prisma.role.findUnique({ where: { id } });

  if (!existing) {
    throw new AppError(404, 'Role not found', 'NOT_FOUND');
  }

  if (existing.code === 'SUPER_ADMIN' && !actor.isSuperAdmin) {
    throw new AppError(403, 'Only a super admin can modify the super admin role', 'FORBIDDEN');
  }

  if (existing.isSystem && input.code && input.code !== existing.code) {
    throw new AppError(409, 'System role codes cannot be changed', 'SYSTEM_ROLE');
  }

  const role = await prisma.role.update({ where: { id }, data: input, include: roleDetail });

  await recordAudit({
    actorId: actor.id,
    action: 'update',
    module: 'roles',
    entityType: 'Role',
    entityId: role.id,
    details: { fields: Object.keys(input) },
    ipAddress,
  });

  return toRoleResponse(role);
}

export async function deleteRole(actor: AuthUser, id: string, ipAddress?: string) {
  const role = await prisma.role.findUnique({
    where: { id },
    include: { _count: { select: { users: true } } },
  });

  if (!role) {
    throw new AppError(404, 'Role not found', 'NOT_FOUND');
  }

  if (role.isSystem) {
    throw new AppError(409, 'System roles cannot be deleted', 'SYSTEM_ROLE');
  }

  if (role._count.users > 0) {
    throw new AppError(409, 'Role is assigned to users and cannot be deleted', 'ROLE_IN_USE');
  }

  await prisma.role.delete({ where: { id } });

  await recordAudit({
    actorId: actor.id,
    action: 'delete',
    module: 'roles',
    entityType: 'Role',
    entityId: id,
    details: { code: role.code },
    ipAddress,
  });
}

export async function setRolePermissions(
  actor: AuthUser,
  id: string,
  permissionIds: string[],
  ipAddress?: string,
) {
  const role = await prisma.role.findUnique({ where: { id } });

  if (!role) {
    throw new AppError(404, 'Role not found', 'NOT_FOUND');
  }

  if (role.code === 'SUPER_ADMIN' && !actor.isSuperAdmin) {
    throw new AppError(403, 'Only a super admin can modify the super admin role', 'FORBIDDEN');
  }

  const uniqueIds = [...new Set(permissionIds)];
  const permissions = await prisma.permission.findMany({
    where: { id: { in: uniqueIds } },
  });

  if (permissions.length !== uniqueIds.length) {
    throw new AppError(400, 'One or more permissions do not exist', 'INVALID_PERMISSION');
  }

  assertCanGrantPermissions(
    actor,
    permissions.map((permission) => permission.code),
  );

  const updated = await prisma.$transaction(async (tx) => {
    await tx.rolePermission.deleteMany({ where: { roleId: id } });

    if (uniqueIds.length > 0) {
      await tx.rolePermission.createMany({
        data: uniqueIds.map((permissionId) => ({ roleId: id, permissionId })),
      });
    }

    return tx.role.findUniqueOrThrow({ where: { id }, include: roleDetail });
  });

  await recordAudit({
    actorId: actor.id,
    action: 'update_permissions',
    module: 'roles',
    entityType: 'Role',
    entityId: id,
    details: { permissionIds: uniqueIds },
    ipAddress,
  });

  return toRoleResponse(updated);
}
