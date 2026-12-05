import { prisma } from '../../config/prisma.js';
import type { Prisma } from '../../generated/prisma/client.js';
import type { AuthUser } from '../../types/auth.js';
import { AppError } from '../../utils/app-error.js';
import { recordAudit } from '../../utils/audit.js';
import { paginatedResponse, paginationArgs } from '../../utils/pagination.js';
import type { BrandListQuery, CreateBrandInput, UpdateBrandInput } from './brand.schemas.js';

const brandDetail = {
  _count: { select: { products: true } },
} satisfies Prisma.BrandInclude;

export async function listBrands(query: BrandListQuery) {
  const where: Prisma.BrandWhereInput = {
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
    prisma.brand.findMany({
      where,
      include: brandDetail,
      orderBy: { [query.sortBy]: query.sortOrder } as Prisma.BrandOrderByWithRelationInput,
      ...paginationArgs(query),
    }),
    prisma.brand.count({ where }),
  ]);

  return paginatedResponse(data, total, query);
}

export async function getBrand(id: string) {
  const brand = await prisma.brand.findUnique({ where: { id }, include: brandDetail });

  if (!brand) {
    throw new AppError(404, 'Brand not found', 'NOT_FOUND');
  }

  return brand;
}

export async function createBrand(actor: AuthUser, input: CreateBrandInput, ipAddress?: string) {
  const brand = await prisma.brand.create({ data: input, include: brandDetail });

  await recordAudit({
    actorId: actor.id,
    action: 'create',
    module: 'brands',
    entityType: 'Brand',
    entityId: brand.id,
    details: { code: brand.code },
    ipAddress,
  });

  return brand;
}

export async function updateBrand(
  actor: AuthUser,
  id: string,
  input: UpdateBrandInput,
  ipAddress?: string,
) {
  const existing = await prisma.brand.findUnique({ where: { id }, select: { id: true } });

  if (!existing) {
    throw new AppError(404, 'Brand not found', 'NOT_FOUND');
  }

  const brand = await prisma.brand.update({ where: { id }, data: input, include: brandDetail });

  await recordAudit({
    actorId: actor.id,
    action: 'update',
    module: 'brands',
    entityType: 'Brand',
    entityId: id,
    details: { fields: Object.keys(input) },
    ipAddress,
  });

  return brand;
}

export async function setBrandActive(
  actor: AuthUser,
  id: string,
  isActive: boolean,
  ipAddress?: string,
) {
  const brand = await prisma.brand.update({
    where: { id },
    data: { isActive },
    include: brandDetail,
  });

  await recordAudit({
    actorId: actor.id,
    action: isActive ? 'activate' : 'deactivate',
    module: 'brands',
    entityType: 'Brand',
    entityId: id,
    ipAddress,
  });

  return brand;
}

export async function deleteBrand(actor: AuthUser, id: string, ipAddress?: string) {
  const brand = await prisma.brand.findUnique({
    where: { id },
    include: { _count: { select: { products: true } } },
  });

  if (!brand) {
    throw new AppError(404, 'Brand not found', 'NOT_FOUND');
  }

  if (brand._count.products > 0) {
    throw new AppError(409, 'Brand is used by products and cannot be deleted', 'BRAND_IN_USE');
  }

  await prisma.brand.delete({ where: { id } });

  await recordAudit({
    actorId: actor.id,
    action: 'delete',
    module: 'brands',
    entityType: 'Brand',
    entityId: id,
    details: { code: brand.code },
    ipAddress,
  });
}
