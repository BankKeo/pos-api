import { prisma } from '../../config/prisma.js';
import type { Prisma } from '../../generated/prisma/client.js';
import type { AuthUser } from '../../types/auth.js';
import { assertStoreAccess, hasAllStoreAccess } from '../../utils/access.js';
import { AppError } from '../../utils/app-error.js';
import { recordAudit } from '../../utils/audit.js';
import { paginatedResponse, paginationArgs, paginationMeta } from '../../utils/pagination.js';
import { generateDocumentNumber } from '../inventory/inventory.helpers.js';
import {
  getReportRange,
  resolveReportTimezone,
  zonedStartOfDay,
} from '../reports/report.helpers.js';
import type {
  CreateExpenseInput,
  ExpenseListQuery,
  UpdateExpenseInput,
} from './expense.schemas.js';

const expenseDetail = {
  store: { select: { id: true, name: true, code: true } },
  category: { select: { id: true, name: true, code: true } },
  createdByUser: { select: { id: true, name: true, username: true } },
} satisfies Prisma.ExpenseInclude;

function parseExpenseDate(value: string, timeZone: string): Date {
  if (/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return zonedStartOfDay(value, timeZone);
  }

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    throw new AppError(400, 'Invalid expense date', 'INVALID_EXPENSE_DATE');
  }

  return date;
}

async function assertCategory(categoryId: string) {
  const category = await prisma.expenseCategory.findUnique({
    where: { id: categoryId },
    select: { id: true, isActive: true, name: true },
  });

  if (!category) {
    throw new AppError(400, 'Expense category does not exist', 'INVALID_EXPENSE_CATEGORY');
  }

  if (!category.isActive) {
    throw new AppError(400, 'Expense category is inactive', 'EXPENSE_CATEGORY_INACTIVE');
  }

  return category;
}

async function findExpense(id: string) {
  const expense = await prisma.expense.findUnique({
    where: { id },
    include: expenseDetail,
  });

  if (!expense) {
    throw new AppError(404, 'Expense not found', 'NOT_FOUND');
  }

  return expense;
}

export async function listExpenses(actor: AuthUser, query: ExpenseListQuery) {
  if (query.storeId) {
    assertStoreAccess(actor, query.storeId);
  }

  const timeZone = await resolveReportTimezone(query.storeId);
  const range = getReportRange(query, timeZone);

  const where: Prisma.ExpenseWhereInput = {
    ...(hasAllStoreAccess(actor) ? {} : { storeId: { in: actor.storeIds } }),
    ...(query.storeId ? { storeId: query.storeId } : {}),
    ...(query.categoryId ? { categoryId: query.categoryId } : {}),
    ...(query.paymentMethod ? { paymentMethod: query.paymentMethod } : {}),
    ...(range.from || range.toExclusive
      ? {
          expenseDate: {
            ...(range.from ? { gte: range.from } : {}),
            ...(range.toExclusive ? { lt: range.toExclusive } : {}),
          },
        }
      : {}),
    ...(query.search
      ? {
          OR: [
            { description: { contains: query.search, mode: 'insensitive' } },
            { referenceNumber: { contains: query.search, mode: 'insensitive' } },
            { category: { is: { name: { contains: query.search, mode: 'insensitive' } } } },
          ],
        }
      : {}),
  };

  const [data, total] = await Promise.all([
    prisma.expense.findMany({
      where,
      include: expenseDetail,
      orderBy: { [query.sortBy]: query.sortOrder } as Prisma.ExpenseOrderByWithRelationInput,
      ...paginationArgs(query),
    }),
    prisma.expense.count({ where }),
  ]);

  return {
    ...paginatedResponse(data, total, query),
    meta: {
      ...paginationMeta(total, query),
      timezone: timeZone,
    },
  };
}

export async function getExpense(actor: AuthUser, id: string) {
  const expense = await findExpense(id);
  assertStoreAccess(actor, expense.storeId);
  return expense;
}

export async function createExpense(
  actor: AuthUser,
  input: CreateExpenseInput,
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

  await assertCategory(input.categoryId);
  const timeZone = await resolveReportTimezone(input.storeId);
  const expenseDate = parseExpenseDate(input.expenseDate, timeZone);

  const expense = await prisma.expense.create({
    data: {
      expenseNumber: generateDocumentNumber('EXP'),
      storeId: input.storeId,
      categoryId: input.categoryId,
      paymentMethod: input.paymentMethod,
      expenseDate,
      description: input.description,
      referenceNumber: input.referenceNumber,
      amount: input.amount,
      createdBy: actor.id,
    },
    include: expenseDetail,
  });

  await recordAudit({
    actorId: actor.id,
    storeId: expense.storeId,
    action: 'create',
    module: 'expenses',
    entityType: 'Expense',
    entityId: expense.id,
    details: {
      expenseNumber: expense.expenseNumber,
      amount: expense.amount.toString(),
    },
    ipAddress,
  });

  return expense;
}

export async function updateExpense(
  actor: AuthUser,
  id: string,
  input: UpdateExpenseInput,
  ipAddress?: string,
) {
  const existing = await findExpense(id);
  assertStoreAccess(actor, existing.storeId);

  if (input.categoryId) {
    await assertCategory(input.categoryId);
  }

  if (input.storeId && input.storeId !== existing.storeId) {
    assertStoreAccess(actor, input.storeId);
  }

  const storeId = input.storeId ?? existing.storeId;
  const timeZone = await resolveReportTimezone(storeId);
  const expenseDate = input.expenseDate ? parseExpenseDate(input.expenseDate, timeZone) : undefined;

  const expense = await prisma.expense.update({
    where: { id },
    data: {
      ...(input.storeId ? { storeId: input.storeId } : {}),
      ...(input.categoryId ? { categoryId: input.categoryId } : {}),
      ...(input.paymentMethod ? { paymentMethod: input.paymentMethod } : {}),
      ...(expenseDate ? { expenseDate } : {}),
      ...(input.description === undefined ? {} : { description: input.description }),
      ...(input.referenceNumber === undefined ? {} : { referenceNumber: input.referenceNumber }),
      ...(input.amount ? { amount: input.amount } : {}),
    },
    include: expenseDetail,
  });

  await recordAudit({
    actorId: actor.id,
    storeId: expense.storeId,
    action: 'update',
    module: 'expenses',
    entityType: 'Expense',
    entityId: id,
    details: { fields: Object.keys(input) },
    ipAddress,
  });

  return expense;
}

export async function deleteExpense(actor: AuthUser, id: string, ipAddress?: string) {
  const existing = await findExpense(id);
  assertStoreAccess(actor, existing.storeId);

  await prisma.expense.delete({ where: { id } });

  await recordAudit({
    actorId: actor.id,
    storeId: existing.storeId,
    action: 'delete',
    module: 'expenses',
    entityType: 'Expense',
    entityId: id,
    details: { expenseNumber: existing.expenseNumber },
    ipAddress,
  });
}
