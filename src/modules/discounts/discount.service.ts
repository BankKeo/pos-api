import { prisma } from '../../config/prisma.js';
import type { Prisma } from '../../generated/prisma/client.js';
import type { AuthUser } from '../../types/auth.js';
import { AppError } from '../../utils/app-error.js';
import { recordAudit } from '../../utils/audit.js';
import { paginatedResponse, paginationArgs } from '../../utils/pagination.js';
import type {
  CreateDiscountInput,
  DiscountListQuery,
  UpdateDiscountInput,
} from './discount.schemas.js';

function validateRules(
  type: 'PERCENTAGE' | 'FIXED',
  value: Prisma.Decimal,
  startDate?: Date | null,
  endDate?: Date | null,
) {
  if (type === 'PERCENTAGE' && value.gt(100)) {
    throw new AppError(400, 'Percentage discount cannot exceed 100', 'INVALID_DISCOUNT_VALUE');
  }

  if (startDate && endDate && startDate > endDate) {
    throw new AppError(
      400,
      'Discount start date must be before the end date',
      'INVALID_DISCOUNT_DATES',
    );
  }
}

export async function listDiscounts(_actor: AuthUser, query: DiscountListQuery) {
  const where: Prisma.DiscountWhereInput = {
    ...(query.type ? { type: query.type } : {}),
    ...(query.isActive === undefined ? {} : { isActive: query.isActive }),
    ...(query.search
      ? {
          OR: [
            { name: { contains: query.search, mode: 'insensitive' } },
            { code: { contains: query.search, mode: 'insensitive' } },
          ],
        }
      : {}),
  };

  const [data, total] = await Promise.all([
    prisma.discount.findMany({
      where,
      orderBy: { [query.sortBy]: query.sortOrder } as Prisma.DiscountOrderByWithRelationInput,
      ...paginationArgs(query),
    }),
    prisma.discount.count({ where }),
  ]);

  return paginatedResponse(data, total, query);
}

export async function getDiscount(id: string) {
  const discount = await prisma.discount.findUnique({ where: { id } });

  if (!discount) {
    throw new AppError(404, 'Discount not found', 'NOT_FOUND');
  }

  return discount;
}

export async function createDiscount(
  actor: AuthUser,
  input: CreateDiscountInput,
  ipAddress?: string,
) {
  validateRules(input.type, input.value, input.startDate, input.endDate);

  const discount = await prisma.discount.create({
    data: {
      name: input.name,
      code: input.code,
      type: input.type,
      value: input.value,
      startDate: input.startDate,
      endDate: input.endDate,
      minPurchaseAmount: input.minPurchaseAmount,
      maxDiscountAmount: input.maxDiscountAmount,
      isActive: input.isActive ?? true,
    },
  });

  await recordAudit({
    actorId: actor.id,
    action: 'create',
    module: 'discounts',
    entityType: 'Discount',
    entityId: discount.id,
    details: { code: discount.code, type: discount.type },
    ipAddress,
  });

  return discount;
}

export async function updateDiscount(
  actor: AuthUser,
  id: string,
  input: UpdateDiscountInput,
  ipAddress?: string,
) {
  const existing = await getDiscount(id);

  validateRules(
    input.type ?? existing.type,
    input.value ?? existing.value,
    input.startDate === undefined ? existing.startDate : input.startDate,
    input.endDate === undefined ? existing.endDate : input.endDate,
  );

  const discount = await prisma.discount.update({
    where: { id },
    data: input,
  });

  await recordAudit({
    actorId: actor.id,
    action: 'update',
    module: 'discounts',
    entityType: 'Discount',
    entityId: id,
    details: { fields: Object.keys(input) },
    ipAddress,
  });

  return discount;
}

export async function setDiscountActive(
  actor: AuthUser,
  id: string,
  isActive: boolean,
  ipAddress?: string,
) {
  await getDiscount(id);

  const discount = await prisma.discount.update({
    where: { id },
    data: { isActive },
  });

  await recordAudit({
    actorId: actor.id,
    action: isActive ? 'activate' : 'deactivate',
    module: 'discounts',
    entityType: 'Discount',
    entityId: id,
    ipAddress,
  });

  return discount;
}
