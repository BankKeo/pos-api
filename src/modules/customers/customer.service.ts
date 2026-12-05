import { prisma } from '../../config/prisma.js';
import type { Prisma } from '../../generated/prisma/client.js';
import type { AuthUser } from '../../types/auth.js';
import { AppError } from '../../utils/app-error.js';
import { recordAudit } from '../../utils/audit.js';
import { paginatedResponse, paginationArgs } from '../../utils/pagination.js';
import type {
  CreateCustomerInput,
  CustomerListQuery,
  UpdateCustomerInput,
} from './customer.schemas.js';

export async function listCustomers(query: CustomerListQuery) {
  const where: Prisma.CustomerWhereInput = {
    ...(query.isActive === undefined ? {} : { isActive: query.isActive }),
    ...(query.isWalkIn === undefined ? {} : { isWalkIn: query.isWalkIn }),
    ...(query.city ? { city: { equals: query.city, mode: 'insensitive' } } : {}),
    ...(query.country ? { country: { equals: query.country, mode: 'insensitive' } } : {}),
    ...(query.search
      ? {
          OR: [
            { name: { contains: query.search, mode: 'insensitive' } },
            { code: { contains: query.search, mode: 'insensitive' } },
            { phone: { contains: query.search, mode: 'insensitive' } },
            { email: { contains: query.search, mode: 'insensitive' } },
          ],
        }
      : {}),
  };

  const [data, total] = await Promise.all([
    prisma.customer.findMany({
      where,
      orderBy: { [query.sortBy]: query.sortOrder } as Prisma.CustomerOrderByWithRelationInput,
      ...paginationArgs(query),
    }),
    prisma.customer.count({ where }),
  ]);

  return paginatedResponse(data, total, query);
}

export async function getCustomer(id: string) {
  const customer = await prisma.customer.findUnique({ where: { id } });

  if (!customer) {
    throw new AppError(404, 'Customer not found', 'NOT_FOUND');
  }

  return customer;
}

export async function createCustomer(
  actor: AuthUser,
  input: CreateCustomerInput,
  ipAddress?: string,
) {
  const customer = await prisma.customer.create({ data: input });

  await recordAudit({
    actorId: actor.id,
    action: 'create',
    module: 'customers',
    entityType: 'Customer',
    entityId: customer.id,
    details: { code: customer.code },
    ipAddress,
  });

  return customer;
}

export async function updateCustomer(
  actor: AuthUser,
  id: string,
  input: UpdateCustomerInput,
  ipAddress?: string,
) {
  const existing = await prisma.customer.findUnique({ where: { id }, select: { id: true } });

  if (!existing) {
    throw new AppError(404, 'Customer not found', 'NOT_FOUND');
  }

  const customer = await prisma.customer.update({ where: { id }, data: input });

  await recordAudit({
    actorId: actor.id,
    action: 'update',
    module: 'customers',
    entityType: 'Customer',
    entityId: customer.id,
    details: { fields: Object.keys(input) },
    ipAddress,
  });

  return customer;
}

export async function setCustomerActive(
  actor: AuthUser,
  id: string,
  isActive: boolean,
  ipAddress?: string,
) {
  const customer = await prisma.customer.update({ where: { id }, data: { isActive } });

  await recordAudit({
    actorId: actor.id,
    action: isActive ? 'activate' : 'deactivate',
    module: 'customers',
    entityType: 'Customer',
    entityId: customer.id,
    ipAddress,
  });

  return customer;
}

export async function deleteCustomer(actor: AuthUser, id: string, ipAddress?: string) {
  const customer = await prisma.customer.findUnique({
    where: { id },
    select: { id: true, code: true },
  });

  if (!customer) {
    throw new AppError(404, 'Customer not found', 'NOT_FOUND');
  }

  await prisma.customer.delete({ where: { id } });

  await recordAudit({
    actorId: actor.id,
    action: 'delete',
    module: 'customers',
    entityType: 'Customer',
    entityId: id,
    details: { code: customer.code },
    ipAddress,
  });
}
