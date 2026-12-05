import type { Prisma } from '../../generated/prisma/client.js';
import type { AuthUser } from '../../types/auth.js';

export const userAccessInclude = {
  roles: {
    select: {
      role: {
        select: {
          id: true,
          code: true,
          name: true,
          permissions: {
            select: {
              permission: { select: { id: true, code: true, name: true, module: true } },
            },
          },
        },
      },
    },
  },
  stores: {
    select: {
      storeId: true,
      store: { select: { id: true, code: true, name: true } },
    },
  },
} satisfies Prisma.UserInclude;

export type UserWithAccess = Prisma.UserGetPayload<{ include: typeof userAccessInclude }>;

export interface PublicRole {
  id: string;
  code: string;
  name: string;
}

export interface PublicStore {
  id: string;
  code: string;
  name: string;
}

export interface PublicUser {
  id: string;
  name: string;
  username: string;
  email: string;
  phone: string | null;
  isActive: boolean;
  lastLoginAt: Date | null;
  defaultStoreId: string | null;
  roles: PublicRole[];
  permissions: string[];
  stores: PublicStore[];
  createdAt: Date;
  updatedAt: Date;
}

export function toPublicUser(user: UserWithAccess): PublicUser {
  const roles = user.roles
    .map(({ role }) => ({ id: role.id, code: role.code, name: role.name }))
    .sort((a, b) => a.code.localeCompare(b.code));

  const permissions = [
    ...new Set(
      user.roles.flatMap(({ role }) => role.permissions.map(({ permission }) => permission.code)),
    ),
  ].sort();

  const stores = user.stores
    .map(({ store }) => ({ id: store.id, code: store.code, name: store.name }))
    .sort((a, b) => a.name.localeCompare(b.name));

  return {
    id: user.id,
    name: user.name,
    username: user.username,
    email: user.email,
    phone: user.phone,
    isActive: user.isActive,
    lastLoginAt: user.lastLoginAt,
    defaultStoreId: user.defaultStoreId,
    roles,
    permissions,
    stores,
    createdAt: user.createdAt,
    updatedAt: user.updatedAt,
  };
}

export function toAuthUser(user: UserWithAccess): AuthUser {
  const publicUser = toPublicUser(user);

  return {
    id: user.id,
    name: user.name,
    username: user.username,
    email: user.email,
    isSuperAdmin: publicUser.roles.some((role) => role.code === 'SUPER_ADMIN'),
    roles: publicUser.roles.map((role) => role.code),
    permissions: publicUser.permissions,
    storeIds: publicUser.stores.map((store) => store.id),
  };
}
