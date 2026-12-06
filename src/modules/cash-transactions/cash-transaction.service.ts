import { prisma } from '../../config/prisma.js';
import type { Prisma } from '../../generated/prisma/client.js';
import type { AuthUser } from '../../types/auth.js';
import { assertStoreAccess, hasAllStoreAccess } from '../../utils/access.js';
import { AppError } from '../../utils/app-error.js';
import { recordAudit } from '../../utils/audit.js';
import { paginatedResponse, paginationArgs } from '../../utils/pagination.js';
import { generateDocumentNumber, userSummary } from '../inventory/inventory.helpers.js';
import type {
  CashTransactionListQuery,
  CreateCashTransactionInput,
} from './cash-transaction.schemas.js';

const cashTransactionDetail = {
  store: { select: { id: true, name: true, code: true } },
  register: { select: { id: true, name: true, code: true } },
  createdByUser: { select: userSummary },
} satisfies Prisma.CashTransactionInclude;

export async function listCashTransactions(actor: AuthUser, query: CashTransactionListQuery) {
  if (query.storeId) {
    assertStoreAccess(actor, query.storeId);
  }

  const where: Prisma.CashTransactionWhereInput = {
    ...(query.storeId ? { storeId: query.storeId } : {}),
    ...(query.registerId ? { registerId: query.registerId } : {}),
    ...(query.type ? { type: query.type } : {}),
    ...(query.createdBy ? { createdBy: query.createdBy } : {}),
    ...(query.createdFrom || query.createdTo
      ? {
          createdAt: {
            ...(query.createdFrom ? { gte: query.createdFrom } : {}),
            ...(query.createdTo ? { lte: query.createdTo } : {}),
          },
        }
      : {}),
    ...(hasAllStoreAccess(actor) ? {} : { storeId: { in: actor.storeIds } }),
    ...(query.search
      ? {
          OR: [
            { transactionNumber: { contains: query.search, mode: 'insensitive' } },
            { reason: { contains: query.search, mode: 'insensitive' } },
            { note: { contains: query.search, mode: 'insensitive' } },
          ],
        }
      : {}),
  };

  const [data, total] = await Promise.all([
    prisma.cashTransaction.findMany({
      where,
      include: cashTransactionDetail,
      orderBy: {
        [query.sortBy]: query.sortOrder,
      } as Prisma.CashTransactionOrderByWithRelationInput,
      ...paginationArgs(query),
    }),
    prisma.cashTransaction.count({ where }),
  ]);

  return paginatedResponse(data, total, query);
}

export async function getCashTransaction(actor: AuthUser, id: string) {
  const transaction = await prisma.cashTransaction.findUnique({
    where: { id },
    include: cashTransactionDetail,
  });

  if (!transaction) {
    throw new AppError(404, 'Cash transaction not found', 'NOT_FOUND');
  }

  assertStoreAccess(actor, transaction.storeId);
  return transaction;
}

export async function createCashTransaction(
  actor: AuthUser,
  input: CreateCashTransactionInput,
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

  if (input.registerId) {
    const register = await prisma.register.findUnique({
      where: { id: input.registerId },
      select: { id: true, storeId: true, isActive: true },
    });

    if (!register) {
      throw new AppError(400, 'Register does not exist', 'INVALID_REGISTER');
    }

    if (register.storeId !== store.id) {
      throw new AppError(400, 'Register does not belong to the store', 'REGISTER_STORE_MISMATCH');
    }

    if (!register.isActive) {
      throw new AppError(400, 'Register is inactive', 'REGISTER_INACTIVE');
    }
  }

  const transaction = await prisma.cashTransaction.create({
    data: {
      transactionNumber: generateDocumentNumber(input.type === 'CASH_IN' ? 'CIN' : 'COUT'),
      storeId: store.id,
      registerId: input.registerId,
      type: input.type,
      amount: input.amount,
      reason: input.reason,
      note: input.note,
      createdBy: actor.id,
    },
    include: cashTransactionDetail,
  });

  await recordAudit({
    actorId: actor.id,
    storeId: store.id,
    action: input.type === 'CASH_IN' ? 'cash_in' : 'cash_out',
    module: 'cash-transactions',
    entityType: 'CashTransaction',
    entityId: transaction.id,
    details: { transactionNumber: transaction.transactionNumber, amount: input.amount.toString() },
    ipAddress,
  });

  return transaction;
}
