import { prisma } from '../../config/prisma.js';
import type { Prisma } from '../../generated/prisma/client.js';
import type { AuthUser } from '../../types/auth.js';
import { assertStoreAccess, hasAllStoreAccess, hasPermission } from '../../utils/access.js';
import { AppError } from '../../utils/app-error.js';
import { recordAudit } from '../../utils/audit.js';
import { paginatedResponse, paginationArgs } from '../../utils/pagination.js';
import { userSummary } from '../inventory/inventory.helpers.js';
import { assertHeldSaleAccess } from '../pos/pos.helpers.js';
import type {
  CreateHeldSaleInput,
  HeldSaleItemInput,
  HeldSaleListQuery,
  UpdateHeldSaleInput,
} from './held-sale.schemas.js';

const heldSaleDetail = {
  store: { select: { id: true, name: true, code: true } },
  register: { select: { id: true, name: true, code: true } },
  shift: { select: { id: true, shiftNumber: true, status: true } },
  cashier: { select: userSummary },
  customer: { select: { id: true, name: true, code: true, phone: true } },
} satisfies Prisma.HeldSaleInclude;

function serializeItems(items: HeldSaleItemInput[]): Prisma.InputJsonValue {
  return items.map((item) => ({
    productId: item.productId,
    quantity: item.quantity.toString(),
    ...(item.discountCode ? { discountCode: item.discountCode } : {}),
    ...(item.discountAmount ? { discountAmount: item.discountAmount.toString() } : {}),
  }));
}

async function assertCustomer(customerId: string) {
  const customer = await prisma.customer.findUnique({
    where: { id: customerId },
    select: { id: true, isActive: true },
  });

  if (!customer) {
    throw new AppError(400, 'Customer does not exist', 'INVALID_CUSTOMER');
  }

  if (!customer.isActive) {
    throw new AppError(400, 'Customer is inactive', 'CUSTOMER_INACTIVE');
  }
}

async function assertHeldItems(items: HeldSaleItemInput[]) {
  const productIds = items.map((item) => item.productId);

  if (new Set(productIds).size !== productIds.length) {
    throw new AppError(400, 'Duplicate products are not allowed', 'DUPLICATE_PRODUCT');
  }

  const products = await prisma.product.findMany({
    where: { id: { in: productIds } },
    select: { id: true, sku: true, isActive: true },
  });

  if (products.length !== productIds.length) {
    throw new AppError(400, 'One or more products do not exist', 'INVALID_PRODUCT');
  }

  const inactive = products.find((product) => !product.isActive);

  if (inactive) {
    throw new AppError(400, `Product ${inactive.sku} is inactive`, 'PRODUCT_INACTIVE');
  }
}

async function findHeldSale(actor: AuthUser, id: string) {
  const held = await prisma.heldSale.findUnique({ where: { id }, include: heldSaleDetail });

  if (!held) {
    throw new AppError(404, 'Held sale not found', 'NOT_FOUND');
  }

  assertStoreAccess(actor, held.storeId);
  assertHeldSaleAccess(actor, held);
  return held;
}

export async function listHeldSales(actor: AuthUser, query: HeldSaleListQuery) {
  if (query.storeId) {
    assertStoreAccess(actor, query.storeId);
  }

  const canViewAll = hasPermission(actor, 'sales.view_all');

  const where: Prisma.HeldSaleWhereInput = {
    ...(hasAllStoreAccess(actor) ? {} : { storeId: { in: actor.storeIds } }),
    ...(query.storeId ? { storeId: query.storeId } : {}),
    ...(query.registerId ? { registerId: query.registerId } : {}),
    ...(query.shiftId ? { shiftId: query.shiftId } : {}),
    ...(query.customerId ? { customerId: query.customerId } : {}),
    ...(query.status ? { status: query.status } : {}),
    ...(canViewAll
      ? query.cashierId
        ? { cashierId: query.cashierId }
        : {}
      : { cashierId: actor.id }),
    ...(query.search
      ? {
          OR: [
            { note: { contains: query.search, mode: 'insensitive' } },
            { customer: { is: { name: { contains: query.search, mode: 'insensitive' } } } },
          ],
        }
      : {}),
  };

  const [data, total] = await Promise.all([
    prisma.heldSale.findMany({
      where,
      include: heldSaleDetail,
      orderBy: { [query.sortBy]: query.sortOrder } as Prisma.HeldSaleOrderByWithRelationInput,
      ...paginationArgs(query),
    }),
    prisma.heldSale.count({ where }),
  ]);

  return paginatedResponse(data, total, query);
}

export async function getHeldSale(actor: AuthUser, id: string) {
  return findHeldSale(actor, id);
}

export async function createHeldSale(
  actor: AuthUser,
  input: CreateHeldSaleInput,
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

  const register = await prisma.register.findUnique({
    where: { id: input.registerId },
    select: { id: true, storeId: true, isActive: true, code: true },
  });

  if (!register) {
    throw new AppError(400, 'Register does not exist', 'INVALID_REGISTER');
  }

  if (register.storeId !== input.storeId) {
    throw new AppError(400, 'Register does not belong to the store', 'REGISTER_STORE_MISMATCH');
  }

  if (!register.isActive) {
    throw new AppError(400, 'Register is inactive', 'REGISTER_INACTIVE');
  }

  const shift = await prisma.shift.findFirst({
    where: { registerId: register.id, status: 'OPEN' },
    select: { id: true, cashierId: true },
  });

  if (!shift) {
    throw new AppError(409, 'An open cashier shift is required', 'NO_OPEN_SHIFT');
  }

  if (shift.cashierId !== actor.id && !hasPermission(actor, 'shifts.manage')) {
    throw new AppError(403, 'You are not the cashier for this open shift', 'FORBIDDEN');
  }

  if (input.customerId) {
    await assertCustomer(input.customerId);
  }

  await assertHeldItems(input.items);

  const held = await prisma.heldSale.create({
    data: {
      storeId: input.storeId,
      registerId: register.id,
      shiftId: shift.id,
      cashierId: actor.id,
      customerId: input.customerId,
      items: serializeItems(input.items),
      note: input.note,
    },
    include: heldSaleDetail,
  });

  await recordAudit({
    actorId: actor.id,
    storeId: input.storeId,
    action: 'hold',
    module: 'held-sales',
    entityType: 'HeldSale',
    entityId: held.id,
    details: { register: register.code },
    ipAddress,
  });

  return held;
}

export async function updateHeldSale(
  actor: AuthUser,
  id: string,
  input: UpdateHeldSaleInput,
  ipAddress?: string,
) {
  const existing = await findHeldSale(actor, id);

  if (existing.status !== 'ON_HOLD') {
    throw new AppError(409, 'Held sale is no longer open', 'HELD_SALE_NOT_OPEN');
  }

  if (input.customerId) {
    await assertCustomer(input.customerId);
  }

  if (input.items) {
    await assertHeldItems(input.items);
  }

  const held = await prisma.heldSale.update({
    where: { id },
    data: {
      ...(input.customerId === undefined ? {} : { customerId: input.customerId }),
      ...(input.note === undefined ? {} : { note: input.note }),
      ...(input.items ? { items: serializeItems(input.items) } : {}),
    },
    include: heldSaleDetail,
  });

  await recordAudit({
    actorId: actor.id,
    storeId: existing.storeId,
    action: 'update',
    module: 'held-sales',
    entityType: 'HeldSale',
    entityId: id,
    details: { fields: Object.keys(input) },
    ipAddress,
  });

  return held;
}

export async function resumeHeldSale(actor: AuthUser, id: string, ipAddress?: string) {
  const existing = await findHeldSale(actor, id);

  if (existing.status !== 'ON_HOLD') {
    throw new AppError(409, 'Held sale is no longer open', 'HELD_SALE_NOT_OPEN');
  }

  const held = await prisma.heldSale.update({
    where: { id },
    data: { status: 'RESUMED' },
    include: heldSaleDetail,
  });

  await recordAudit({
    actorId: actor.id,
    storeId: existing.storeId,
    action: 'resume',
    module: 'held-sales',
    entityType: 'HeldSale',
    entityId: id,
    ipAddress,
  });

  return held;
}

export async function cancelHeldSale(actor: AuthUser, id: string, ipAddress?: string) {
  const existing = await findHeldSale(actor, id);

  if (existing.status !== 'ON_HOLD') {
    throw new AppError(409, 'Held sale is no longer open', 'HELD_SALE_NOT_OPEN');
  }

  const held = await prisma.heldSale.update({
    where: { id },
    data: { status: 'CANCELLED' },
    include: heldSaleDetail,
  });

  await recordAudit({
    actorId: actor.id,
    storeId: existing.storeId,
    action: 'cancel',
    module: 'held-sales',
    entityType: 'HeldSale',
    entityId: id,
    ipAddress,
  });

  return held;
}
