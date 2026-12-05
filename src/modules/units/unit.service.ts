import { prisma } from '../../config/prisma.js';
import type { Prisma } from '../../generated/prisma/client.js';
import type { AuthUser } from '../../types/auth.js';
import { AppError } from '../../utils/app-error.js';
import { recordAudit } from '../../utils/audit.js';
import { paginatedResponse, paginationArgs } from '../../utils/pagination.js';
import type { CreateUnitInput, UnitListQuery, UpdateUnitInput } from './unit.schemas.js';

const unitDetail = {
  _count: { select: { products: true } },
} satisfies Prisma.UnitInclude;

export async function listUnits(query: UnitListQuery) {
  const where: Prisma.UnitWhereInput = {
    ...(query.isActive === undefined ? {} : { isActive: query.isActive }),
    ...(query.search
      ? {
          OR: [
            { name: { contains: query.search, mode: 'insensitive' } },
            { code: { contains: query.search, mode: 'insensitive' } },
            { abbreviation: { contains: query.search, mode: 'insensitive' } },
            { description: { contains: query.search, mode: 'insensitive' } },
          ],
        }
      : {}),
  };

  const [data, total] = await Promise.all([
    prisma.unit.findMany({
      where,
      include: unitDetail,
      orderBy: { [query.sortBy]: query.sortOrder } as Prisma.UnitOrderByWithRelationInput,
      ...paginationArgs(query),
    }),
    prisma.unit.count({ where }),
  ]);

  return paginatedResponse(data, total, query);
}

export async function getUnit(id: string) {
  const unit = await prisma.unit.findUnique({ where: { id }, include: unitDetail });

  if (!unit) {
    throw new AppError(404, 'Unit not found', 'NOT_FOUND');
  }

  return unit;
}

export async function createUnit(actor: AuthUser, input: CreateUnitInput, ipAddress?: string) {
  const unit = await prisma.unit.create({ data: input, include: unitDetail });

  await recordAudit({
    actorId: actor.id,
    action: 'create',
    module: 'units',
    entityType: 'Unit',
    entityId: unit.id,
    details: { code: unit.code },
    ipAddress,
  });

  return unit;
}

export async function updateUnit(
  actor: AuthUser,
  id: string,
  input: UpdateUnitInput,
  ipAddress?: string,
) {
  const existing = await prisma.unit.findUnique({ where: { id }, select: { id: true } });

  if (!existing) {
    throw new AppError(404, 'Unit not found', 'NOT_FOUND');
  }

  const unit = await prisma.unit.update({ where: { id }, data: input, include: unitDetail });

  await recordAudit({
    actorId: actor.id,
    action: 'update',
    module: 'units',
    entityType: 'Unit',
    entityId: id,
    details: { fields: Object.keys(input) },
    ipAddress,
  });

  return unit;
}

export async function setUnitActive(
  actor: AuthUser,
  id: string,
  isActive: boolean,
  ipAddress?: string,
) {
  const unit = await prisma.unit.update({
    where: { id },
    data: { isActive },
    include: unitDetail,
  });

  await recordAudit({
    actorId: actor.id,
    action: isActive ? 'activate' : 'deactivate',
    module: 'units',
    entityType: 'Unit',
    entityId: id,
    ipAddress,
  });

  return unit;
}

export async function deleteUnit(actor: AuthUser, id: string, ipAddress?: string) {
  const unit = await prisma.unit.findUnique({
    where: { id },
    include: { _count: { select: { products: true } } },
  });

  if (!unit) {
    throw new AppError(404, 'Unit not found', 'NOT_FOUND');
  }

  if (unit._count.products > 0) {
    throw new AppError(409, 'Unit is used by products and cannot be deleted', 'UNIT_IN_USE');
  }

  await prisma.unit.delete({ where: { id } });

  await recordAudit({
    actorId: actor.id,
    action: 'delete',
    module: 'units',
    entityType: 'Unit',
    entityId: id,
    details: { code: unit.code },
    ipAddress,
  });
}
