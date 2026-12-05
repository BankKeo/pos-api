import { prisma } from '../../config/prisma.js';
import type { Prisma } from '../../generated/prisma/client.js';
import type { AuthUser } from '../../types/auth.js';
import {
  assertCanGrantPermissions,
  hasAllPermissions,
  hasAllStoreAccess,
} from '../../utils/access.js';
import { AppError } from '../../utils/app-error.js';
import { recordAudit } from '../../utils/audit.js';
import { paginatedResponse, paginationArgs } from '../../utils/pagination.js';
import { hashPassword } from '../../utils/password.js';
import type { CreateUserInput, UpdateUserInput, UserListQuery } from './user.schemas.js';
import { toPublicUser, userAccessInclude, type UserWithAccess } from './user.select.js';

const ADMIN_ROLE_CODES = ['SUPER_ADMIN', 'ADMIN'];

const roleWithPermissions = {
  permissions: { select: { permission: { select: { code: true } } } },
} satisfies Prisma.RoleInclude;

type RoleWithPermissions = Prisma.RoleGetPayload<{ include: typeof roleWithPermissions }>;

function unique<T>(values: T[]): T[] {
  return [...new Set(values)];
}

function isAdminRoles(roleCodes: string[]): boolean {
  return roleCodes.some((code) => ADMIN_ROLE_CODES.includes(code));
}

function rolePermissionCodes(roles: RoleWithPermissions[]): string[] {
  return unique(roles.flatMap((role) => role.permissions.map(({ permission }) => permission.code)));
}

async function assertActorCanAssignRoles(actor: AuthUser, roleIds: string[]) {
  const uniqueIds = unique(roleIds);
  const roles = await prisma.role.findMany({
    where: { id: { in: uniqueIds } },
    include: roleWithPermissions,
  });

  if (roles.length !== uniqueIds.length) {
    throw new AppError(400, 'One or more roles do not exist', 'INVALID_ROLE');
  }

  if (!actor.isSuperAdmin && roles.some((role) => role.code === 'SUPER_ADMIN')) {
    throw new AppError(403, 'Only a super admin can assign the super admin role', 'FORBIDDEN');
  }

  assertCanGrantPermissions(actor, rolePermissionCodes(roles));

  return roles;
}

async function validateStores(storeIds: string[]): Promise<void> {
  if (storeIds.length === 0) {
    return;
  }

  const count = await prisma.store.count({ where: { id: { in: storeIds } } });

  if (count !== storeIds.length) {
    throw new AppError(400, 'One or more stores do not exist', 'INVALID_STORE');
  }
}

function assertStoresInScope(actor: AuthUser, storeIds: string[]): void {
  if (hasAllStoreAccess(actor)) {
    return;
  }

  if (storeIds.some((storeId) => !actor.storeIds.includes(storeId))) {
    throw new AppError(403, 'You do not have access to one or more stores', 'STORE_ACCESS_DENIED');
  }
}

function targetStoreIds(user: UserWithAccess): string[] {
  return user.stores.map(({ storeId }) => storeId);
}

function assertCanManageTarget(actor: AuthUser, target: UserWithAccess): void {
  if (!actor.isSuperAdmin) {
    if (target.roles.some(({ role }) => role.code === 'SUPER_ADMIN')) {
      throw new AppError(403, 'Only a super admin can manage a super admin', 'FORBIDDEN');
    }

    const targetPermissions = unique(
      target.roles.flatMap(({ role }) => role.permissions.map(({ permission }) => permission.code)),
    );

    if (!hasAllPermissions(actor, targetPermissions)) {
      throw new AppError(
        403,
        'You cannot manage a user with permissions you do not possess',
        'PRIVILEGE_ESCALATION',
      );
    }
  }

  if (target.id === actor.id || hasAllStoreAccess(actor)) {
    return;
  }

  const stores = targetStoreIds(target);
  const sharesStore = stores.some((storeId) => actor.storeIds.includes(storeId));

  if (!sharesStore) {
    throw new AppError(403, 'You do not have access to this user', 'STORE_ACCESS_DENIED');
  }
}

async function assertNotLastActiveAdministrator(userId: string): Promise<void> {
  const otherActiveAdmins = await prisma.user.count({
    where: {
      id: { not: userId },
      isActive: true,
      roles: { some: { role: { code: { in: ADMIN_ROLE_CODES } } } },
    },
  });

  if (otherActiveAdmins === 0) {
    throw new AppError(
      409,
      'The last active administrator cannot be removed, deactivated or demoted',
      'LAST_ADMIN',
    );
  }
}

export async function listUsers(actor: AuthUser, query: UserListQuery) {
  const conditions: Prisma.UserWhereInput[] = [];

  if (!hasAllStoreAccess(actor)) {
    conditions.push({
      OR: [
        { id: actor.id },
        { stores: { some: { storeId: { in: actor.storeIds } } } },
        { defaultStoreId: { in: actor.storeIds } },
      ],
    });
  }

  if (query.roleId) {
    conditions.push({ roles: { some: { roleId: query.roleId } } });
  }

  if (query.storeId) {
    conditions.push({ stores: { some: { storeId: query.storeId } } });
  }

  const where: Prisma.UserWhereInput = {
    ...(query.isActive === undefined ? {} : { isActive: query.isActive }),
    ...(query.search
      ? {
          OR: [
            { name: { contains: query.search, mode: 'insensitive' } },
            { username: { contains: query.search, mode: 'insensitive' } },
            { email: { contains: query.search, mode: 'insensitive' } },
            { phone: { contains: query.search, mode: 'insensitive' } },
          ],
        }
      : {}),
    ...(conditions.length > 0 ? { AND: conditions } : {}),
  };

  const [users, total] = await Promise.all([
    prisma.user.findMany({
      where,
      include: userAccessInclude,
      orderBy: { [query.sortBy]: query.sortOrder } as Prisma.UserOrderByWithRelationInput,
      ...paginationArgs(query),
    }),
    prisma.user.count({ where }),
  ]);

  return paginatedResponse(users.map(toPublicUser), total, query);
}

export async function getUser(actor: AuthUser, id: string) {
  const user = await prisma.user.findUnique({ where: { id }, include: userAccessInclude });

  if (!user) {
    throw new AppError(404, 'User not found', 'NOT_FOUND');
  }

  assertCanManageTarget(actor, user);

  return toPublicUser(user);
}

export async function createUser(actor: AuthUser, input: CreateUserInput, ipAddress?: string) {
  const { roleIds, storeIds = [], defaultStoreId, password, ...scalars } = input;
  const uniqueRoleIds = unique(roleIds);
  const uniqueStoreIds = unique(storeIds);

  await assertActorCanAssignRoles(actor, uniqueRoleIds);
  await validateStores(uniqueStoreIds);
  assertStoresInScope(actor, uniqueStoreIds);

  if (defaultStoreId && !uniqueStoreIds.includes(defaultStoreId)) {
    throw new AppError(
      400,
      'The default store must be one of the assigned stores',
      'INVALID_DEFAULT_STORE',
    );
  }

  const passwordHash = await hashPassword(password);

  const user = await prisma.$transaction(async (tx) => {
    const created = await tx.user.create({
      data: {
        ...scalars,
        passwordHash,
        defaultStoreId: defaultStoreId ?? null,
      },
    });

    await tx.userRole.createMany({
      data: uniqueRoleIds.map((roleId) => ({ userId: created.id, roleId })),
    });

    if (uniqueStoreIds.length > 0) {
      await tx.userStore.createMany({
        data: uniqueStoreIds.map((storeId) => ({ userId: created.id, storeId })),
      });
    }

    return tx.user.findUniqueOrThrow({ where: { id: created.id }, include: userAccessInclude });
  });

  await recordAudit({
    actorId: actor.id,
    action: 'create',
    module: 'users',
    entityType: 'User',
    entityId: user.id,
    details: { username: user.username, roles: roleIds },
    ipAddress,
  });

  return toPublicUser(user);
}

export async function updateUser(
  actor: AuthUser,
  id: string,
  input: UpdateUserInput,
  ipAddress?: string,
) {
  const target = await prisma.user.findUnique({ where: { id }, include: userAccessInclude });

  if (!target) {
    throw new AppError(404, 'User not found', 'NOT_FOUND');
  }

  assertCanManageTarget(actor, target);

  const { roleIds, storeIds, defaultStoreId, ...scalars } = input;
  const currentRoleCodes = target.roles.map(({ role }) => role.code);
  let finalRoleCodes = currentRoleCodes;

  if (roleIds) {
    const roles = await assertActorCanAssignRoles(actor, roleIds);
    finalRoleCodes = roles.map((role) => role.code);
  }

  if (target.isActive && isAdminRoles(currentRoleCodes) && !isAdminRoles(finalRoleCodes)) {
    await assertNotLastActiveAdministrator(target.id);
  }

  if (input.isActive === false && target.isActive && isAdminRoles(currentRoleCodes)) {
    await assertNotLastActiveAdministrator(target.id);
  }

  const currentStoreIds = targetStoreIds(target);
  const finalStoreIds = storeIds ? unique(storeIds) : currentStoreIds;

  if (storeIds) {
    await validateStores(finalStoreIds);
    assertStoresInScope(actor, finalStoreIds);
  }

  let finalDefaultStoreId = target.defaultStoreId;

  if (defaultStoreId !== undefined) {
    finalDefaultStoreId = defaultStoreId;
  } else if (storeIds && finalDefaultStoreId && !finalStoreIds.includes(finalDefaultStoreId)) {
    finalDefaultStoreId = null;
  }

  if (finalDefaultStoreId && !finalStoreIds.includes(finalDefaultStoreId)) {
    throw new AppError(
      400,
      'The default store must be one of the assigned stores',
      'INVALID_DEFAULT_STORE',
    );
  }

  const user = await prisma.$transaction(async (tx) => {
    await tx.user.update({
      where: { id: target.id },
      data: {
        ...scalars,
        ...(storeIds || defaultStoreId !== undefined
          ? { defaultStoreId: finalDefaultStoreId }
          : {}),
      },
    });

    if (roleIds) {
      await tx.userRole.deleteMany({ where: { userId: target.id } });
      await tx.userRole.createMany({
        data: unique(roleIds).map((roleId) => ({ userId: target.id, roleId })),
      });
    }

    if (storeIds) {
      await tx.userStore.deleteMany({ where: { userId: target.id } });
      if (finalStoreIds.length > 0) {
        await tx.userStore.createMany({
          data: finalStoreIds.map((storeId) => ({ userId: target.id, storeId })),
        });
      }
    }

    return tx.user.findUniqueOrThrow({ where: { id: target.id }, include: userAccessInclude });
  });

  await recordAudit({
    actorId: actor.id,
    action: 'update',
    module: 'users',
    entityType: 'User',
    entityId: target.id,
    details: { fields: Object.keys(input) },
    ipAddress,
  });

  return toPublicUser(user);
}

export async function setUserActive(
  actor: AuthUser,
  id: string,
  isActive: boolean,
  ipAddress?: string,
) {
  const target = await prisma.user.findUnique({ where: { id }, include: userAccessInclude });

  if (!target) {
    throw new AppError(404, 'User not found', 'NOT_FOUND');
  }

  assertCanManageTarget(actor, target);

  if (!isActive && target.id === actor.id) {
    throw new AppError(400, 'You cannot deactivate your own account', 'SELF_DEACTIVATION');
  }

  const targetRoleCodes = target.roles.map(({ role }) => role.code);

  if (!isActive && target.isActive && isAdminRoles(targetRoleCodes)) {
    await assertNotLastActiveAdministrator(target.id);
  }

  const user = await prisma.$transaction(async (tx) => {
    const updated = await tx.user.update({
      where: { id: target.id },
      data: { isActive },
      include: userAccessInclude,
    });

    if (!isActive) {
      await tx.refreshToken.updateMany({
        where: { userId: target.id, revokedAt: null },
        data: { revokedAt: new Date() },
      });
    }

    return updated;
  });

  await recordAudit({
    actorId: actor.id,
    action: isActive ? 'activate' : 'deactivate',
    module: 'users',
    entityType: 'User',
    entityId: target.id,
    ipAddress,
  });

  return toPublicUser(user);
}

export async function deleteUser(actor: AuthUser, id: string, ipAddress?: string) {
  const target = await prisma.user.findUnique({ where: { id }, include: userAccessInclude });

  if (!target) {
    throw new AppError(404, 'User not found', 'NOT_FOUND');
  }

  assertCanManageTarget(actor, target);

  if (target.id === actor.id) {
    throw new AppError(400, 'You cannot delete your own account', 'SELF_DELETE');
  }

  const targetRoleCodes = target.roles.map(({ role }) => role.code);

  if (target.isActive && isAdminRoles(targetRoleCodes)) {
    await assertNotLastActiveAdministrator(target.id);
  }

  await prisma.user.delete({ where: { id: target.id } });

  await recordAudit({
    actorId: actor.id,
    action: 'delete',
    module: 'users',
    entityType: 'User',
    entityId: target.id,
    details: { username: target.username },
    ipAddress,
  });
}

export async function resetUserPassword(
  actor: AuthUser,
  id: string,
  newPassword: string,
  ipAddress?: string,
) {
  const target = await prisma.user.findUnique({ where: { id }, include: userAccessInclude });

  if (!target) {
    throw new AppError(404, 'User not found', 'NOT_FOUND');
  }

  assertCanManageTarget(actor, target);

  const passwordHash = await hashPassword(newPassword);

  await prisma.$transaction([
    prisma.user.update({ where: { id: target.id }, data: { passwordHash } }),
    prisma.refreshToken.updateMany({
      where: { userId: target.id, revokedAt: null },
      data: { revokedAt: new Date() },
    }),
  ]);

  await recordAudit({
    actorId: actor.id,
    action: 'reset_password',
    module: 'users',
    entityType: 'User',
    entityId: target.id,
    ipAddress,
  });
}
