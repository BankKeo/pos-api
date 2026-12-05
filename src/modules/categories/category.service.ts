import { prisma } from '../../config/prisma.js';
import type { Prisma } from '../../generated/prisma/client.js';
import type { AuthUser } from '../../types/auth.js';
import { AppError } from '../../utils/app-error.js';
import { recordAudit } from '../../utils/audit.js';
import { paginatedResponse, paginationArgs } from '../../utils/pagination.js';
import { assertValidCategoryParent } from './category.hierarchy.js';
import type {
  CategoryListQuery,
  CreateCategoryInput,
  UpdateCategoryInput,
} from './category.schemas.js';

const categoryDetail = {
  parent: { select: { id: true, name: true, code: true } },
  _count: { select: { children: true, products: true } },
} satisfies Prisma.CategoryInclude;

async function lookupParent(id: string): Promise<string | null | undefined> {
  const category = await prisma.category.findUnique({
    where: { id },
    select: { parentId: true },
  });

  return category ? category.parentId : undefined;
}

export async function listCategories(query: CategoryListQuery) {
  const where: Prisma.CategoryWhereInput = {
    ...(query.isActive === undefined ? {} : { isActive: query.isActive }),
    ...(query.rootOnly ? { parentId: null } : query.parentId ? { parentId: query.parentId } : {}),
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
    prisma.category.findMany({
      where,
      include: categoryDetail,
      orderBy: { [query.sortBy]: query.sortOrder } as Prisma.CategoryOrderByWithRelationInput,
      ...paginationArgs(query),
    }),
    prisma.category.count({ where }),
  ]);

  return paginatedResponse(data, total, query);
}

export async function getCategory(id: string) {
  const category = await prisma.category.findUnique({
    where: { id },
    include: {
      ...categoryDetail,
      children: { select: { id: true, name: true, code: true, isActive: true } },
    },
  });

  if (!category) {
    throw new AppError(404, 'Category not found', 'NOT_FOUND');
  }

  return category;
}

export async function createCategory(
  actor: AuthUser,
  input: CreateCategoryInput,
  ipAddress?: string,
) {
  await assertValidCategoryParent(null, input.parentId ?? null, lookupParent);

  const category = await prisma.category.create({ data: input, include: categoryDetail });

  await recordAudit({
    actorId: actor.id,
    action: 'create',
    module: 'categories',
    entityType: 'Category',
    entityId: category.id,
    details: { code: category.code, parentId: category.parentId },
    ipAddress,
  });

  return category;
}

export async function updateCategory(
  actor: AuthUser,
  id: string,
  input: UpdateCategoryInput,
  ipAddress?: string,
) {
  const existing = await prisma.category.findUnique({ where: { id }, select: { id: true } });

  if (!existing) {
    throw new AppError(404, 'Category not found', 'NOT_FOUND');
  }

  if (input.parentId !== undefined) {
    await assertValidCategoryParent(id, input.parentId, lookupParent);
  }

  const category = await prisma.category.update({
    where: { id },
    data: input,
    include: categoryDetail,
  });

  await recordAudit({
    actorId: actor.id,
    action: 'update',
    module: 'categories',
    entityType: 'Category',
    entityId: id,
    details: { fields: Object.keys(input) },
    ipAddress,
  });

  return category;
}

export async function setCategoryActive(
  actor: AuthUser,
  id: string,
  isActive: boolean,
  ipAddress?: string,
) {
  const category = await prisma.category.update({
    where: { id },
    data: { isActive },
    include: categoryDetail,
  });

  await recordAudit({
    actorId: actor.id,
    action: isActive ? 'activate' : 'deactivate',
    module: 'categories',
    entityType: 'Category',
    entityId: id,
    ipAddress,
  });

  return category;
}

export async function deleteCategory(actor: AuthUser, id: string, ipAddress?: string) {
  const category = await prisma.category.findUnique({
    where: { id },
    include: { _count: { select: { children: true, products: true } } },
  });

  if (!category) {
    throw new AppError(404, 'Category not found', 'NOT_FOUND');
  }

  if (category._count.children > 0) {
    throw new AppError(
      409,
      'Category has child categories and cannot be deleted',
      'CATEGORY_HAS_CHILDREN',
    );
  }

  if (category._count.products > 0) {
    throw new AppError(
      409,
      'Category is used by products and cannot be deleted',
      'CATEGORY_IN_USE',
    );
  }

  await prisma.category.delete({ where: { id } });

  await recordAudit({
    actorId: actor.id,
    action: 'delete',
    module: 'categories',
    entityType: 'Category',
    entityId: id,
    details: { code: category.code },
    ipAddress,
  });
}
