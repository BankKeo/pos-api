import { prisma } from '../../config/prisma.js';
import type { Prisma } from '../../generated/prisma/client.js';
import type { AuthUser } from '../../types/auth.js';
import { assertStoreAccess, hasAllStoreAccess } from '../../utils/access.js';
import { AppError } from '../../utils/app-error.js';
import { recordAudit } from '../../utils/audit.js';
import { paginatedResponse, paginationArgs } from '../../utils/pagination.js';
import type { CreateStoreInput, StoreListQuery, UpdateStoreInput } from './store.schemas.js';

const storeCounts = {
  _count: { select: { users: true, settings: true } },
} satisfies Prisma.StoreInclude;

export async function listStores(actor: AuthUser, query: StoreListQuery) {
  const where: Prisma.StoreWhereInput = {
    ...(query.isActive === undefined ? {} : { isActive: query.isActive }),
    ...(hasAllStoreAccess(actor) ? {} : { id: { in: actor.storeIds } }),
    ...(query.search
      ? {
          OR: [
            { name: { contains: query.search, mode: 'insensitive' } },
            { code: { contains: query.search, mode: 'insensitive' } },
            { city: { contains: query.search, mode: 'insensitive' } },
            { phone: { contains: query.search, mode: 'insensitive' } },
            { email: { contains: query.search, mode: 'insensitive' } },
          ],
        }
      : {}),
  };

  const [data, total] = await Promise.all([
    prisma.store.findMany({
      where,
      include: storeCounts,
      orderBy: { [query.sortBy]: query.sortOrder } as Prisma.StoreOrderByWithRelationInput,
      ...paginationArgs(query),
    }),
    prisma.store.count({ where }),
  ]);

  return paginatedResponse(data, total, query);
}

export async function getStore(actor: AuthUser, id: string) {
  assertStoreAccess(actor, id);

  const store = await prisma.store.findUnique({ where: { id }, include: storeCounts });

  if (!store) {
    throw new AppError(404, 'Store not found', 'NOT_FOUND');
  }

  return store;
}

export async function createStore(actor: AuthUser, input: CreateStoreInput, ipAddress?: string) {
  const store = await prisma.store.create({ data: input });

  await recordAudit({
    actorId: actor.id,
    storeId: store.id,
    action: 'create',
    module: 'stores',
    entityType: 'Store',
    entityId: store.id,
    details: { code: store.code, name: store.name },
    ipAddress,
  });

  return store;
}

export async function updateStore(
  actor: AuthUser,
  id: string,
  input: UpdateStoreInput,
  ipAddress?: string,
) {
  assertStoreAccess(actor, id);

  const existing = await prisma.store.findUnique({ where: { id }, select: { id: true } });

  if (!existing) {
    throw new AppError(404, 'Store not found', 'NOT_FOUND');
  }

  const store = await prisma.store.update({ where: { id }, data: input, include: storeCounts });

  await recordAudit({
    actorId: actor.id,
    storeId: store.id,
    action: 'update',
    module: 'stores',
    entityType: 'Store',
    entityId: store.id,
    details: { fields: Object.keys(input) },
    ipAddress,
  });

  return store;
}

export async function setStoreActive(
  actor: AuthUser,
  id: string,
  isActive: boolean,
  ipAddress?: string,
) {
  assertStoreAccess(actor, id);

  const store = await prisma.store.update({ where: { id }, data: { isActive } });

  await recordAudit({
    actorId: actor.id,
    storeId: store.id,
    action: isActive ? 'activate' : 'deactivate',
    module: 'stores',
    entityType: 'Store',
    entityId: store.id,
    ipAddress,
  });

  return store;
}

export async function deleteStore(actor: AuthUser, id: string, ipAddress?: string) {
  assertStoreAccess(actor, id);

  const [store, assignedUsers, defaultUsers, settings] = await Promise.all([
    prisma.store.findUnique({ where: { id }, select: { id: true, code: true } }),
    prisma.userStore.count({ where: { storeId: id } }),
    prisma.user.count({ where: { defaultStoreId: id } }),
    prisma.storeSetting.count({ where: { storeId: id } }),
  ]);

  if (!store) {
    throw new AppError(404, 'Store not found', 'NOT_FOUND');
  }

  if (assignedUsers > 0 || defaultUsers > 0 || settings > 0) {
    throw new AppError(
      409,
      'Store is in use. Deactivate it instead of deleting it.',
      'STORE_IN_USE',
    );
  }

  await prisma.store.delete({ where: { id } });

  await recordAudit({
    actorId: actor.id,
    action: 'delete',
    module: 'stores',
    entityType: 'Store',
    entityId: id,
    details: { code: store.code },
    ipAddress,
  });
}
