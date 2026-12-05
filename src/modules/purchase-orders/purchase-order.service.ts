import { prisma } from '../../config/prisma.js';
import { Prisma } from '../../generated/prisma/client.js';
import type { AuthUser } from '../../types/auth.js';
import { assertStoreAccess, hasAllStoreAccess } from '../../utils/access.js';
import { AppError } from '../../utils/app-error.js';
import { recordAudit } from '../../utils/audit.js';
import { paginatedResponse, paginationArgs } from '../../utils/pagination.js';
import {
  assertStatus,
  assertTrackedProducts,
  assertWarehouseInStore,
  generateDocumentNumber,
  getStore,
  productSummary,
  userSummary,
  warehouseSummary,
} from '../inventory/inventory.helpers.js';
import type {
  CreatePurchaseOrderInput,
  PurchaseOrderItemInput,
  PurchaseOrderListQuery,
  UpdatePurchaseOrderInput,
} from './purchase-order.schemas.js';

const purchaseOrderDetail = {
  store: { select: { id: true, name: true, code: true } },
  supplier: { select: { id: true, name: true, code: true } },
  warehouse: { select: warehouseSummary },
  createdByUser: { select: userSummary },
  approvedByUser: { select: userSummary },
  items: {
    include: { product: { select: productSummary } },
    orderBy: { productId: 'asc' },
  },
} satisfies Prisma.PurchaseOrderInclude;

async function assertSupplier(supplierId: string) {
  const supplier = await prisma.supplier.findUnique({
    where: { id: supplierId },
    select: { id: true, name: true, code: true, isActive: true },
  });

  if (!supplier) {
    throw new AppError(400, 'Supplier does not exist', 'INVALID_SUPPLIER');
  }

  if (!supplier.isActive) {
    throw new AppError(400, 'Supplier is inactive', 'SUPPLIER_INACTIVE');
  }

  return supplier;
}

function assertDates(orderDate: Date, expectedDate?: Date | null) {
  if (expectedDate && expectedDate < orderDate) {
    throw new AppError(
      400,
      'Expected delivery date cannot be before the order date',
      'INVALID_DELIVERY_DATE',
    );
  }
}

async function buildItems(items: PurchaseOrderItemInput[]) {
  const products = await assertTrackedProducts(items.map((item) => item.productId));

  let subtotal = new Prisma.Decimal(0);
  let discountAmount = new Prisma.Decimal(0);
  let taxAmount = new Prisma.Decimal(0);
  let totalAmount = new Prisma.Decimal(0);

  const rows = items.map((item) => {
    const gross = item.quantity.mul(item.unitCost).toDecimalPlaces(2);
    const discount = item.discountAmount ?? new Prisma.Decimal(0);
    const tax = item.taxAmount ?? new Prisma.Decimal(0);

    if (discount.gt(gross)) {
      const product = products.get(item.productId)!;
      throw new AppError(
        400,
        `Discount for product ${product.sku} cannot exceed its line amount`,
        'INVALID_DISCOUNT',
      );
    }

    const lineTotal = gross.minus(discount).plus(tax);

    subtotal = subtotal.plus(gross);
    discountAmount = discountAmount.plus(discount);
    taxAmount = taxAmount.plus(tax);
    totalAmount = totalAmount.plus(lineTotal);

    return {
      productId: item.productId,
      quantity: item.quantity,
      unitCost: item.unitCost,
      discountAmount: discount,
      taxAmount: tax,
      totalAmount: lineTotal,
    };
  });

  return {
    rows,
    subtotal: subtotal.toDecimalPlaces(2),
    discountAmount: discountAmount.toDecimalPlaces(2),
    taxAmount: taxAmount.toDecimalPlaces(2),
    totalAmount: totalAmount.toDecimalPlaces(2),
  };
}

async function findPurchaseOrder(id: string) {
  const order = await prisma.purchaseOrder.findUnique({
    where: { id },
    include: purchaseOrderDetail,
  });

  if (!order) {
    throw new AppError(404, 'Purchase order not found', 'NOT_FOUND');
  }

  return order;
}

export async function listPurchaseOrders(actor: AuthUser, query: PurchaseOrderListQuery) {
  if (query.storeId) {
    assertStoreAccess(actor, query.storeId);
  }

  const where: Prisma.PurchaseOrderWhereInput = {
    ...(hasAllStoreAccess(actor) ? {} : { storeId: { in: actor.storeIds } }),
    ...(query.storeId ? { storeId: query.storeId } : {}),
    ...(query.supplierId ? { supplierId: query.supplierId } : {}),
    ...(query.warehouseId ? { warehouseId: query.warehouseId } : {}),
    ...(query.status ? { status: query.status } : {}),
    ...(query.search
      ? {
          OR: [
            { orderNumber: { contains: query.search, mode: 'insensitive' } },
            { note: { contains: query.search, mode: 'insensitive' } },
            { supplier: { is: { name: { contains: query.search, mode: 'insensitive' } } } },
          ],
        }
      : {}),
  };

  const [data, total] = await Promise.all([
    prisma.purchaseOrder.findMany({
      where,
      include: purchaseOrderDetail,
      orderBy: {
        [query.sortBy]: query.sortOrder,
      } as Prisma.PurchaseOrderOrderByWithRelationInput,
      ...paginationArgs(query),
    }),
    prisma.purchaseOrder.count({ where }),
  ]);

  return paginatedResponse(data, total, query);
}

export async function getPurchaseOrder(actor: AuthUser, id: string) {
  const order = await findPurchaseOrder(id);
  assertStoreAccess(actor, order.storeId);
  return order;
}

export async function createPurchaseOrder(
  actor: AuthUser,
  input: CreatePurchaseOrderInput,
  ipAddress?: string,
) {
  assertStoreAccess(actor, input.storeId);

  const store = await getStore(input.storeId);

  if (!store.isActive) {
    throw new AppError(400, 'Store is inactive', 'STORE_INACTIVE');
  }

  await assertSupplier(input.supplierId);
  await assertWarehouseInStore(input.warehouseId, input.storeId);

  const orderDate = input.orderDate ?? new Date();
  assertDates(orderDate, input.expectedDate);

  const { rows, subtotal, discountAmount, taxAmount, totalAmount } = await buildItems(input.items);

  const order = await prisma.purchaseOrder.create({
    data: {
      orderNumber: generateDocumentNumber('PO'),
      storeId: input.storeId,
      supplierId: input.supplierId,
      warehouseId: input.warehouseId,
      orderDate,
      expectedDate: input.expectedDate,
      note: input.note,
      createdBy: actor.id,
      subtotal,
      discountAmount,
      taxAmount,
      totalAmount,
      items: { create: rows },
    },
    include: purchaseOrderDetail,
  });

  await recordAudit({
    actorId: actor.id,
    storeId: order.storeId,
    action: 'create',
    module: 'purchase-orders',
    entityType: 'PurchaseOrder',
    entityId: order.id,
    details: { orderNumber: order.orderNumber, totalAmount: order.totalAmount.toString() },
    ipAddress,
  });

  return order;
}

export async function updatePurchaseOrder(
  actor: AuthUser,
  id: string,
  input: UpdatePurchaseOrderInput,
  ipAddress?: string,
) {
  const existing = await findPurchaseOrder(id);
  assertStoreAccess(actor, existing.storeId);
  assertStatus(existing.status, ['DRAFT'], 'Purchase order');

  if (input.supplierId) {
    await assertSupplier(input.supplierId);
  }

  if (input.warehouseId) {
    await assertWarehouseInStore(input.warehouseId, existing.storeId);
  }

  const orderDate = input.orderDate ?? existing.orderDate;
  const expectedDate =
    input.expectedDate === undefined ? existing.expectedDate : input.expectedDate;
  assertDates(orderDate, expectedDate);

  const totals = input.items ? await buildItems(input.items) : undefined;

  const order = await prisma.$transaction(async (tx) => {
    const claimed = await tx.purchaseOrder.updateMany({
      where: { id, status: 'DRAFT' },
      data: { updatedAt: new Date() },
    });

    if (claimed.count === 0) {
      throw new AppError(
        409,
        'Purchase order has already been processed',
        'INVALID_STATUS_TRANSITION',
      );
    }

    if (totals && input.items) {
      await tx.purchaseOrderItem.deleteMany({ where: { purchaseOrderId: id } });
      await tx.purchaseOrderItem.createMany({
        data: totals.rows.map((row) => ({ ...row, purchaseOrderId: id })),
      });
    }

    return tx.purchaseOrder.update({
      where: { id },
      data: {
        ...(input.supplierId ? { supplierId: input.supplierId } : {}),
        ...(input.warehouseId ? { warehouseId: input.warehouseId } : {}),
        ...(input.orderDate ? { orderDate: input.orderDate } : {}),
        ...(input.expectedDate === undefined ? {} : { expectedDate: input.expectedDate }),
        ...(input.note === undefined ? {} : { note: input.note }),
        ...(totals
          ? {
              subtotal: totals.subtotal,
              discountAmount: totals.discountAmount,
              taxAmount: totals.taxAmount,
              totalAmount: totals.totalAmount,
            }
          : {}),
      },
      include: purchaseOrderDetail,
    });
  });

  await recordAudit({
    actorId: actor.id,
    storeId: existing.storeId,
    action: 'update',
    module: 'purchase-orders',
    entityType: 'PurchaseOrder',
    entityId: id,
    details: { fields: Object.keys(input) },
    ipAddress,
  });

  return order;
}

export async function approvePurchaseOrder(actor: AuthUser, id: string, ipAddress?: string) {
  const existing = await findPurchaseOrder(id);
  assertStoreAccess(actor, existing.storeId);
  assertStatus(existing.status, ['DRAFT'], 'Purchase order');

  const approved = await prisma.purchaseOrder.updateMany({
    where: { id, status: 'DRAFT' },
    data: { status: 'APPROVED', approvedBy: actor.id },
  });

  if (approved.count === 0) {
    throw new AppError(
      409,
      'Purchase order has already been processed',
      'INVALID_STATUS_TRANSITION',
    );
  }

  await recordAudit({
    actorId: actor.id,
    storeId: existing.storeId,
    action: 'approve',
    module: 'purchase-orders',
    entityType: 'PurchaseOrder',
    entityId: id,
    details: { orderNumber: existing.orderNumber },
    ipAddress,
  });

  return findPurchaseOrder(id);
}

export async function cancelPurchaseOrder(actor: AuthUser, id: string, ipAddress?: string) {
  const existing = await findPurchaseOrder(id);
  assertStoreAccess(actor, existing.storeId);
  assertStatus(existing.status, ['DRAFT', 'APPROVED'], 'Purchase order');

  const cancelled = await prisma.purchaseOrder.updateMany({
    where: { id, status: { in: ['DRAFT', 'APPROVED'] } },
    data: { status: 'CANCELLED' },
  });

  if (cancelled.count === 0) {
    throw new AppError(
      409,
      'Purchase order has already been processed',
      'INVALID_STATUS_TRANSITION',
    );
  }

  await recordAudit({
    actorId: actor.id,
    storeId: existing.storeId,
    action: 'cancel',
    module: 'purchase-orders',
    entityType: 'PurchaseOrder',
    entityId: id,
    details: { orderNumber: existing.orderNumber },
    ipAddress,
  });

  return findPurchaseOrder(id);
}
