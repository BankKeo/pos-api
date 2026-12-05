import { prisma } from '../../config/prisma.js';
import type { Prisma } from '../../generated/prisma/client.js';
import type { AuthUser } from '../../types/auth.js';
import { AppError } from '../../utils/app-error.js';
import { recordAudit } from '../../utils/audit.js';
import { paginatedResponse, paginationArgs } from '../../utils/pagination.js';
import type {
  CreateSupplierInput,
  SupplierListQuery,
  UpdateSupplierInput,
} from './supplier.schemas.js';

export async function listSuppliers(query: SupplierListQuery) {
  const where: Prisma.SupplierWhereInput = {
    ...(query.isActive === undefined ? {} : { isActive: query.isActive }),
    ...(query.city ? { city: { equals: query.city, mode: 'insensitive' } } : {}),
    ...(query.country ? { country: { equals: query.country, mode: 'insensitive' } } : {}),
    ...(query.search
      ? {
          OR: [
            { name: { contains: query.search, mode: 'insensitive' } },
            { code: { contains: query.search, mode: 'insensitive' } },
            { contactPerson: { contains: query.search, mode: 'insensitive' } },
            { phone: { contains: query.search, mode: 'insensitive' } },
            { email: { contains: query.search, mode: 'insensitive' } },
          ],
        }
      : {}),
  };

  const [data, total] = await Promise.all([
    prisma.supplier.findMany({
      where,
      orderBy: { [query.sortBy]: query.sortOrder } as Prisma.SupplierOrderByWithRelationInput,
      ...paginationArgs(query),
    }),
    prisma.supplier.count({ where }),
  ]);

  return paginatedResponse(data, total, query);
}

export async function getSupplier(id: string) {
  const supplier = await prisma.supplier.findUnique({ where: { id } });

  if (!supplier) {
    throw new AppError(404, 'Supplier not found', 'NOT_FOUND');
  }

  return supplier;
}

export async function createSupplier(
  actor: AuthUser,
  input: CreateSupplierInput,
  ipAddress?: string,
) {
  const supplier = await prisma.supplier.create({ data: input });

  await recordAudit({
    actorId: actor.id,
    action: 'create',
    module: 'suppliers',
    entityType: 'Supplier',
    entityId: supplier.id,
    details: { code: supplier.code },
    ipAddress,
  });

  return supplier;
}

export async function updateSupplier(
  actor: AuthUser,
  id: string,
  input: UpdateSupplierInput,
  ipAddress?: string,
) {
  const existing = await prisma.supplier.findUnique({ where: { id }, select: { id: true } });

  if (!existing) {
    throw new AppError(404, 'Supplier not found', 'NOT_FOUND');
  }

  const supplier = await prisma.supplier.update({ where: { id }, data: input });

  await recordAudit({
    actorId: actor.id,
    action: 'update',
    module: 'suppliers',
    entityType: 'Supplier',
    entityId: supplier.id,
    details: { fields: Object.keys(input) },
    ipAddress,
  });

  return supplier;
}

export async function setSupplierActive(
  actor: AuthUser,
  id: string,
  isActive: boolean,
  ipAddress?: string,
) {
  const supplier = await prisma.supplier.update({ where: { id }, data: { isActive } });

  await recordAudit({
    actorId: actor.id,
    action: isActive ? 'activate' : 'deactivate',
    module: 'suppliers',
    entityType: 'Supplier',
    entityId: supplier.id,
    ipAddress,
  });

  return supplier;
}

export async function deleteSupplier(actor: AuthUser, id: string, ipAddress?: string) {
  const supplier = await prisma.supplier.findUnique({
    where: { id },
    select: { id: true, code: true },
  });

  if (!supplier) {
    throw new AppError(404, 'Supplier not found', 'NOT_FOUND');
  }

  await prisma.supplier.delete({ where: { id } });

  await recordAudit({
    actorId: actor.id,
    action: 'delete',
    module: 'suppliers',
    entityType: 'Supplier',
    entityId: id,
    details: { code: supplier.code },
    ipAddress,
  });
}
