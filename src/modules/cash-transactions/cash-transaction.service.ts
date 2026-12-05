import { prisma } from '../../config/prisma.js';
import type { Prisma } from '../../generated/prisma/client.js';
import type { AuthUser } from '../../types/auth.js';
import { assertStoreAccess, hasAllStoreAccess, hasPermission } from '../../utils/access.js';
import { AppError } from '../../utils/app-error.js';
import { recordAudit } from '../../utils/audit.js';
import { paginatedResponse, paginationArgs } from '../../utils/pagination.js';
import { generateDocumentNumber, userSummary } from '../inventory/inventory.helpers.js';
import type {
  CashTransactionListQuery,
  CreateCashTransactionInput,
} from './cash-transaction.schemas.js';

const cashTransactionDetail = {
  shift: {
    select: {
      id: true,
      shiftNumber: true,
      storeId: true,
      status: true,
      cashierId: true,
      register: { select: { id: true, name: true, code: true } },
    },
  },
  createdByUser: { select: userSummary },
} satisfies Prisma.CashTransactionInclude;

export async function listCashTransactions(actor: AuthUser, query: CashTransactionListQuery) {
  if (query.storeId) {
    assertStoreAccess(actor, query.storeId);
  }

  const where: Prisma.CashTransactionWhereInput = {
    ...(query.shiftId ? { shiftId: query.shiftId } : {}),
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
    ...(hasAllStoreAccess(actor) ? {} : { shift: { is: { storeId: { in: actor.storeIds } } } }),
    ...(query.storeId ? { shift: { is: { storeId: query.storeId } } } : {}),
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

  assertStoreAccess(actor, transaction.shift.storeId);
  return transaction;
}

export async function createCashTransaction(
  actor: AuthUser,
  input: CreateCashTransactionInput,
  ipAddress?: string,
) {
  const shift = input.shiftId
    ? await prisma.shift.findUnique({
        where: { id: input.shiftId },
        select: { id: true, storeId: true, cashierId: true, status: true, shiftNumber: true },
      })
    : await prisma.shift.findFirst({
        where: { cashierId: actor.id, status: 'OPEN' },
        select: { id: true, storeId: true, cashierId: true, status: true, shiftNumber: true },
        orderBy: { openedAt: 'desc' },
      });

  if (!shift) {
    throw new AppError(409, 'An open cashier shift is required', 'NO_OPEN_SHIFT');
  }

  assertStoreAccess(actor, shift.storeId);

  if (shift.status !== 'OPEN') {
    throw new AppError(409, 'Cash transactions require an open shift', 'SHIFT_CLOSED');
  }

  if (shift.cashierId !== actor.id && !hasPermission(actor, 'shifts.manage')) {
    throw new AppError(403, 'You cannot modify another cashier shift', 'FORBIDDEN');
  }

  const transaction = await prisma.cashTransaction.create({
    data: {
      transactionNumber: generateDocumentNumber(input.type === 'CASH_IN' ? 'CIN' : 'COUT'),
      shiftId: shift.id,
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
    storeId: shift.storeId,
    action: input.type === 'CASH_IN' ? 'cash_in' : 'cash_out',
    module: 'cash-transactions',
    entityType: 'CashTransaction',
    entityId: transaction.id,
    details: { transactionNumber: transaction.transactionNumber, amount: input.amount.toString() },
    ipAddress,
  });

  return transaction;
}
