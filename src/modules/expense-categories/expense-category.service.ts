import { prisma } from '../../config/prisma.js';
import type { Prisma } from '../../generated/prisma/client.js';
import type { AuthUser } from '../../types/auth.js';
import { AppError } from '../../utils/app-error.js';
import { recordAudit } from '../../utils/audit.js';
import { paginatedResponse, paginationArgs } from '../../utils/pagination.js';
import type {
  CreateExpenseCategoryInput,
  ExpenseCategoryListQuery,
  UpdateExpenseCategoryInput,
} from './expense-category.schemas.js';

const expenseCategoryDetail = {
  _count: { select: { expenses: true } },
} satisfies Prisma.ExpenseCategoryInclude;

async function getCategory(id: string) {
  const category = await prisma.expenseCategory.findUnique({
    where: { id },
    include: expenseCategoryDetail,
  });

  if (!category) {
    throw new AppError(404, 'Expense category not found', 'NOT_FOUND');
  }

  return category;
}

export async function listExpenseCategories(_actor: AuthUser, query: ExpenseCategoryListQuery) {
  const where: Prisma.ExpenseCategoryWhereInput = {
    ...(query.isActive === undefined ? {} : { isActive: query.isActive }),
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

  const [data, total] = await Promise.all([
    prisma.expenseCategory.findMany({
      where,
      include: expenseCategoryDetail,
      orderBy: {
        [query.sortBy]: query.sortOrder,
      } as Prisma.ExpenseCategoryOrderByWithRelationInput,
      ...paginationArgs(query),
    }),
    prisma.expenseCategory.count({ where }),
  ]);

  return paginatedResponse(data, total, query);
}

export async function getExpenseCategory(_actor: AuthUser, id: string) {
  return getCategory(id);
}

export async function createExpenseCategory(
  actor: AuthUser,
  input: CreateExpenseCategoryInput,
  ipAddress?: string,
) {
  const category = await prisma.expenseCategory.create({
    data: {
      name: input.name,
      code: input.code,
      description: input.description,
      isActive: input.isActive ?? true,
    },
    include: expenseCategoryDetail,
  });

  await recordAudit({
    actorId: actor.id,
    action: 'create',
    module: 'expense-categories',
    entityType: 'ExpenseCategory',
    entityId: category.id,
    details: { code: category.code },
    ipAddress,
  });

  return category;
}

export async function updateExpenseCategory(
  actor: AuthUser,
  id: string,
  input: UpdateExpenseCategoryInput,
  ipAddress?: string,
) {
  await getCategory(id);

  const category = await prisma.expenseCategory.update({
    where: { id },
    data: input,
    include: expenseCategoryDetail,
  });

  await recordAudit({
    actorId: actor.id,
    action: 'update',
    module: 'expense-categories',
    entityType: 'ExpenseCategory',
    entityId: id,
    details: { fields: Object.keys(input) },
    ipAddress,
  });

  return category;
}

export async function deleteExpenseCategory(actor: AuthUser, id: string, ipAddress?: string) {
  const category = await getCategory(id);

  const expenses = await prisma.expense.count({ where: { categoryId: id } });

  if (expenses > 0) {
    throw new AppError(
      409,
      'Expense category is in use. Deactivate it instead of deleting it.',
      'EXPENSE_CATEGORY_IN_USE',
    );
  }

  await prisma.expenseCategory.delete({ where: { id } });

  await recordAudit({
    actorId: actor.id,
    action: 'delete',
    module: 'expense-categories',
    entityType: 'ExpenseCategory',
    entityId: id,
    details: { code: category.code },
    ipAddress,
  });
}
