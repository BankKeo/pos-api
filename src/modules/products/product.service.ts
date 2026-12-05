import { prisma } from '../../config/prisma.js';
import type { Prisma } from '../../generated/prisma/client.js';
import type { AuthUser } from '../../types/auth.js';
import { AppError } from '../../utils/app-error.js';
import { recordAudit } from '../../utils/audit.js';
import { paginatedResponse, paginationArgs } from '../../utils/pagination.js';
import type {
  CreateProductInput,
  ProductListQuery,
  UpdateProductInput,
} from './product.schemas.js';

const productDetail = {
  category: { select: { id: true, name: true, code: true } },
  brand: { select: { id: true, name: true, code: true } },
  unit: { select: { id: true, name: true, code: true, abbreviation: true } },
  tax: { select: { id: true, name: true, code: true, rate: true, type: true, isInclusive: true } },
} satisfies Prisma.ProductInclude;

type ReferenceInput = {
  categoryId?: string;
  unitId?: string;
  brandId?: string | null;
  taxId?: string | null;
};

async function assertReferences(input: ReferenceInput): Promise<void> {
  const [category, unit, brand, tax] = await Promise.all([
    input.categoryId
      ? prisma.category.findUnique({ where: { id: input.categoryId }, select: { id: true } })
      : null,
    input.unitId
      ? prisma.unit.findUnique({ where: { id: input.unitId }, select: { id: true } })
      : null,
    input.brandId
      ? prisma.brand.findUnique({ where: { id: input.brandId }, select: { id: true } })
      : null,
    input.taxId
      ? prisma.tax.findUnique({ where: { id: input.taxId }, select: { id: true } })
      : null,
  ]);

  if (input.categoryId && !category) {
    throw new AppError(400, 'Category does not exist', 'INVALID_CATEGORY');
  }

  if (input.unitId && !unit) {
    throw new AppError(400, 'Unit does not exist', 'INVALID_UNIT');
  }

  if (input.brandId && !brand) {
    throw new AppError(400, 'Brand does not exist', 'INVALID_BRAND');
  }

  if (input.taxId && !tax) {
    throw new AppError(400, 'Tax does not exist', 'INVALID_TAX');
  }
}

export async function listProducts(query: ProductListQuery) {
  const where: Prisma.ProductWhereInput = {
    ...(query.isActive === undefined ? {} : { isActive: query.isActive }),
    ...(query.isTrackInventory === undefined ? {} : { isTrackInventory: query.isTrackInventory }),
    ...(query.categoryId ? { categoryId: query.categoryId } : {}),
    ...(query.brandId ? { brandId: query.brandId } : {}),
    ...(query.unitId ? { unitId: query.unitId } : {}),
    ...(query.taxId ? { taxId: query.taxId } : {}),
    ...(query.search
      ? {
          OR: [
            { name: { contains: query.search, mode: 'insensitive' } },
            { sku: { contains: query.search, mode: 'insensitive' } },
            { barcode: { contains: query.search, mode: 'insensitive' } },
            { description: { contains: query.search, mode: 'insensitive' } },
          ],
        }
      : {}),
  };

  const [data, total] = await Promise.all([
    prisma.product.findMany({
      where,
      include: productDetail,
      orderBy: { [query.sortBy]: query.sortOrder } as Prisma.ProductOrderByWithRelationInput,
      ...paginationArgs(query),
    }),
    prisma.product.count({ where }),
  ]);

  return paginatedResponse(data, total, query);
}

export async function getProduct(id: string) {
  const product = await prisma.product.findUnique({ where: { id }, include: productDetail });

  if (!product) {
    throw new AppError(404, 'Product not found', 'NOT_FOUND');
  }

  return product;
}

export async function createProduct(
  actor: AuthUser,
  input: CreateProductInput,
  ipAddress?: string,
) {
  await assertReferences(input);

  const product = await prisma.product.create({ data: input, include: productDetail });

  await recordAudit({
    actorId: actor.id,
    action: 'create',
    module: 'products',
    entityType: 'Product',
    entityId: product.id,
    details: { sku: product.sku, barcode: product.barcode },
    ipAddress,
  });

  return product;
}

export async function updateProduct(
  actor: AuthUser,
  id: string,
  input: UpdateProductInput,
  ipAddress?: string,
) {
  const existing = await prisma.product.findUnique({ where: { id }, select: { id: true } });

  if (!existing) {
    throw new AppError(404, 'Product not found', 'NOT_FOUND');
  }

  await assertReferences(input);

  const product = await prisma.product.update({
    where: { id },
    data: input,
    include: productDetail,
  });

  await recordAudit({
    actorId: actor.id,
    action: 'update',
    module: 'products',
    entityType: 'Product',
    entityId: id,
    details: { fields: Object.keys(input) },
    ipAddress,
  });

  return product;
}

export async function setProductActive(
  actor: AuthUser,
  id: string,
  isActive: boolean,
  ipAddress?: string,
) {
  const product = await prisma.product.update({
    where: { id },
    data: { isActive },
    include: productDetail,
  });

  await recordAudit({
    actorId: actor.id,
    action: isActive ? 'activate' : 'deactivate',
    module: 'products',
    entityType: 'Product',
    entityId: id,
    ipAddress,
  });

  return product;
}

export async function deleteProduct(actor: AuthUser, id: string, ipAddress?: string) {
  const product = await prisma.product.findUnique({
    where: { id },
    select: { id: true, sku: true },
  });

  if (!product) {
    throw new AppError(404, 'Product not found', 'NOT_FOUND');
  }

  await prisma.product.delete({ where: { id } });

  await recordAudit({
    actorId: actor.id,
    action: 'delete',
    module: 'products',
    entityType: 'Product',
    entityId: id,
    details: { sku: product.sku },
    ipAddress,
  });
}
