import { prisma } from '../../config/prisma.js';
import type { Prisma } from '../../generated/prisma/client.js';
import type { AuthUser } from '../../types/auth.js';
import { assertStoreAccess, hasAllStoreAccess } from '../../utils/access.js';
import { AppError } from '../../utils/app-error.js';
import { recordAudit } from '../../utils/audit.js';
import { paginatedResponse, paginationArgs } from '../../utils/pagination.js';
import type {
  CreateRegisterInput,
  RegisterListQuery,
  UpdateRegisterInput,
} from './register.schemas.js';

const registerDetail = {
  store: { select: { id: true, name: true, code: true } },
  _count: { select: { sales: true } },
} satisfies Prisma.RegisterInclude;

async function findRegister(actor: AuthUser, id: string) {
  const register = await prisma.register.findUnique({
    where: { id },
    select: { id: true, storeId: true, code: true, name: true, isActive: true },
  });

  if (!register) {
    throw new AppError(404, 'Register not found', 'NOT_FOUND');
  }

  assertStoreAccess(actor, register.storeId);
  return register;
}

export async function listRegisters(actor: AuthUser, query: RegisterListQuery) {
  if (query.storeId) {
    assertStoreAccess(actor, query.storeId);
  }

  const where: Prisma.RegisterWhereInput = {
    ...(hasAllStoreAccess(actor) ? {} : { storeId: { in: actor.storeIds } }),
    ...(query.storeId ? { storeId: query.storeId } : {}),
    ...(query.isActive === undefined ? {} : { isActive: query.isActive }),
    ...(query.search
      ? {
          OR: [
            { name: { contains: query.search, mode: 'insensitive' } },
            { code: { contains: query.search, mode: 'insensitive' } },
          ],
        }
      : {}),
  };

  const [data, total] = await Promise.all([
    prisma.register.findMany({
      where,
      include: registerDetail,
      orderBy: { [query.sortBy]: query.sortOrder } as Prisma.RegisterOrderByWithRelationInput,
      ...paginationArgs(query),
    }),
    prisma.register.count({ where }),
  ]);

  return paginatedResponse(data, total, query);
}

export async function getRegister(actor: AuthUser, id: string) {
  await findRegister(actor, id);

  const register = await prisma.register.findUnique({ where: { id }, include: registerDetail });

  if (!register) {
    throw new AppError(404, 'Register not found', 'NOT_FOUND');
  }

  return register;
}

export async function createRegister(
  actor: AuthUser,
  input: CreateRegisterInput,
  ipAddress?: string,
) {
  assertStoreAccess(actor, input.storeId);

  const store = await prisma.store.findUnique({
    where: { id: input.storeId },
    select: { id: true, isActive: true },
  });

  if (!store) {
    throw new AppError(404, 'Store not found', 'NOT_FOUND');
  }

  if (!store.isActive) {
    throw new AppError(400, 'Store is inactive', 'STORE_INACTIVE');
  }

  const register = await prisma.register.create({
    data: {
      storeId: input.storeId,
      name: input.name,
      code: input.code,
      description: input.description,
      isActive: input.isActive ?? true,
    },
    include: registerDetail,
  });

  await recordAudit({
    actorId: actor.id,
    storeId: register.storeId,
    action: 'create',
    module: 'registers',
    entityType: 'Register',
    entityId: register.id,
    details: { code: register.code },
    ipAddress,
  });

  return register;
}

export async function updateRegister(
  actor: AuthUser,
  id: string,
  input: UpdateRegisterInput,
  ipAddress?: string,
) {
  const existing = await findRegister(actor, id);

  const register = await prisma.register.update({
    where: { id },
    data: input,
    include: registerDetail,
  });

  await recordAudit({
    actorId: actor.id,
    storeId: existing.storeId,
    action: 'update',
    module: 'registers',
    entityType: 'Register',
    entityId: id,
    details: { fields: Object.keys(input) },
    ipAddress,
  });

  return register;
}

export async function setRegisterActive(
  actor: AuthUser,
  id: string,
  isActive: boolean,
  ipAddress?: string,
) {
  const existing = await findRegister(actor, id);

  const register = await prisma.register.update({
    where: { id },
    data: { isActive },
    include: registerDetail,
  });

  await recordAudit({
    actorId: actor.id,
    storeId: existing.storeId,
    action: isActive ? 'activate' : 'deactivate',
    module: 'registers',
    entityType: 'Register',
    entityId: id,
    ipAddress,
  });

  return register;
}

export async function deleteRegister(actor: AuthUser, id: string, ipAddress?: string) {
  const existing = await findRegister(actor, id);

  const [sales, heldSales, cashTransactions] = await Promise.all([
    prisma.sale.count({ where: { registerId: id } }),
    prisma.heldSale.count({ where: { registerId: id } }),
    prisma.cashTransaction.count({ where: { registerId: id } }),
  ]);

  if (sales + heldSales + cashTransactions > 0) {
    throw new AppError(
      409,
      'Register has transaction history. Deactivate it instead of deleting it.',
      'REGISTER_IN_USE',
    );
  }

  await prisma.register.delete({ where: { id } });

  await recordAudit({
    actorId: actor.id,
    storeId: existing.storeId,
    action: 'delete',
    module: 'registers',
    entityType: 'Register',
    entityId: id,
    details: { code: existing.code },
    ipAddress,
  });
}
