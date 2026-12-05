import { prisma } from '../../config/prisma.js';
import type { Prisma } from '../../generated/prisma/client.js';
import type { AuthUser } from '../../types/auth.js';
import { AppError } from '../../utils/app-error.js';
import { recordAudit } from '../../utils/audit.js';
import { paginatedResponse, paginationArgs } from '../../utils/pagination.js';
import type { CreateTaxInput, TaxListQuery, UpdateTaxInput } from './tax.schemas.js';
import { assertValidTaxRate } from './tax.rules.js';

const taxDetail = {
  _count: { select: { products: true } },
} satisfies Prisma.TaxInclude;

export async function listTaxes(query: TaxListQuery) {
  const where: Prisma.TaxWhereInput = {
    ...(query.isActive === undefined ? {} : { isActive: query.isActive }),
    ...(query.isInclusive === undefined ? {} : { isInclusive: query.isInclusive }),
    ...(query.type ? { type: query.type } : {}),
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
    prisma.tax.findMany({
      where,
      include: taxDetail,
      orderBy: { [query.sortBy]: query.sortOrder } as Prisma.TaxOrderByWithRelationInput,
      ...paginationArgs(query),
    }),
    prisma.tax.count({ where }),
  ]);

  return paginatedResponse(data, total, query);
}

export async function getTax(id: string) {
  const tax = await prisma.tax.findUnique({ where: { id }, include: taxDetail });

  if (!tax) {
    throw new AppError(404, 'Tax not found', 'NOT_FOUND');
  }

  return tax;
}

export async function createTax(actor: AuthUser, input: CreateTaxInput, ipAddress?: string) {
  assertValidTaxRate(input.type, input.rate);

  const tax = await prisma.tax.create({ data: input, include: taxDetail });

  await recordAudit({
    actorId: actor.id,
    action: 'create',
    module: 'taxes',
    entityType: 'Tax',
    entityId: tax.id,
    details: { code: tax.code },
    ipAddress,
  });

  return tax;
}

export async function updateTax(
  actor: AuthUser,
  id: string,
  input: UpdateTaxInput,
  ipAddress?: string,
) {
  const existing = await prisma.tax.findUnique({ where: { id } });

  if (!existing) {
    throw new AppError(404, 'Tax not found', 'NOT_FOUND');
  }

  assertValidTaxRate(input.type ?? existing.type, input.rate ?? existing.rate);

  const tax = await prisma.tax.update({ where: { id }, data: input, include: taxDetail });

  await recordAudit({
    actorId: actor.id,
    action: 'update',
    module: 'taxes',
    entityType: 'Tax',
    entityId: id,
    details: { fields: Object.keys(input) },
    ipAddress,
  });

  return tax;
}

export async function setTaxActive(
  actor: AuthUser,
  id: string,
  isActive: boolean,
  ipAddress?: string,
) {
  const tax = await prisma.tax.update({
    where: { id },
    data: { isActive },
    include: taxDetail,
  });

  await recordAudit({
    actorId: actor.id,
    action: isActive ? 'activate' : 'deactivate',
    module: 'taxes',
    entityType: 'Tax',
    entityId: id,
    ipAddress,
  });

  return tax;
}

export async function deleteTax(actor: AuthUser, id: string, ipAddress?: string) {
  const tax = await prisma.tax.findUnique({
    where: { id },
    include: { _count: { select: { products: true } } },
  });

  if (!tax) {
    throw new AppError(404, 'Tax not found', 'NOT_FOUND');
  }

  if (tax._count.products > 0) {
    throw new AppError(409, 'Tax is used by products and cannot be deleted', 'TAX_IN_USE');
  }

  await prisma.tax.delete({ where: { id } });

  await recordAudit({
    actorId: actor.id,
    action: 'delete',
    module: 'taxes',
    entityType: 'Tax',
    entityId: id,
    details: { code: tax.code },
    ipAddress,
  });
}
