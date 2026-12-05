import { prisma } from '../../config/prisma.js';
import { Prisma } from '../../generated/prisma/client.js';
import type { AuthUser } from '../../types/auth.js';
import { hasAllStoreAccess } from '../../utils/access.js';
import { AppError } from '../../utils/app-error.js';
import { recordAudit } from '../../utils/audit.js';
import { paginatedResponse, paginationArgs } from '../../utils/pagination.js';
import {
  assertStatus,
  assertTrackedProducts,
  generateDocumentNumber,
  getActiveWarehouseForActor,
  getWarehouseForActor,
  moveStock,
  productSummary,
  REFERENCE_STOCK_ADJUSTMENT,
  userSummary,
  warehouseSummary,
  type Transaction,
} from '../inventory/inventory.helpers.js';
import type {
  AdjustmentItemInput,
  CreateStockAdjustmentInput,
  StockAdjustmentListQuery,
  UpdateStockAdjustmentInput,
} from './stock-adjustment.schemas.js';

const adjustmentDetail = {
  warehouse: { select: warehouseSummary },
  createdByUser: { select: userSummary },
  approvedByUser: { select: userSummary },
  items: { include: { product: { select: productSummary } } },
} satisfies Prisma.StockAdjustmentInclude;

async function buildItems(tx: Transaction, warehouseId: string, items: AdjustmentItemInput[]) {
  const productIds = items.map((item) => item.productId);

  if (new Set(productIds).size !== productIds.length) {
    throw new AppError(400, 'Duplicate products are not allowed', 'DUPLICATE_PRODUCT');
  }

  const products = await assertTrackedProducts(productIds);

  const stocks = await tx.stock.findMany({
    where: { warehouseId, productId: { in: productIds } },
    select: { productId: true, quantity: true },
  });
  const systemQuantities = new Map(stocks.map((stock) => [stock.productId, stock.quantity]));

  return items.map((item) => {
    const product = products.get(item.productId)!;
    const systemQuantity = systemQuantities.get(item.productId) ?? new Prisma.Decimal(0);

    return {
      productId: item.productId,
      systemQuantity,
      countedQuantity: item.countedQuantity,
      difference: item.countedQuantity.minus(systemQuantity),
      unitCost: item.unitCost ?? product.costPrice,
    };
  });
}

async function findAdjustment(id: string) {
  const adjustment = await prisma.stockAdjustment.findUnique({
    where: { id },
    include: adjustmentDetail,
  });

  if (!adjustment) {
    throw new AppError(404, 'Stock adjustment not found', 'NOT_FOUND');
  }

  return adjustment;
}

export async function listStockAdjustments(actor: AuthUser, query: StockAdjustmentListQuery) {
  if (query.warehouseId) {
    await getWarehouseForActor(actor, query.warehouseId);
  }

  const where: Prisma.StockAdjustmentWhereInput = {
    ...(query.warehouseId ? { warehouseId: query.warehouseId } : {}),
    ...(query.status ? { status: query.status } : {}),
    ...(query.createdFrom || query.createdTo
      ? {
          createdAt: {
            ...(query.createdFrom ? { gte: query.createdFrom } : {}),
            ...(query.createdTo ? { lte: query.createdTo } : {}),
          },
        }
      : {}),
    ...(hasAllStoreAccess(actor) ? {} : { warehouse: { is: { storeId: { in: actor.storeIds } } } }),
    ...(query.search
      ? {
          OR: [
            { adjustmentNumber: { contains: query.search, mode: 'insensitive' } },
            { reason: { contains: query.search, mode: 'insensitive' } },
            { note: { contains: query.search, mode: 'insensitive' } },
          ],
        }
      : {}),
  };

  const [data, total] = await Promise.all([
    prisma.stockAdjustment.findMany({
      where,
      include: adjustmentDetail,
      orderBy: {
        [query.sortBy]: query.sortOrder,
      } as Prisma.StockAdjustmentOrderByWithRelationInput,
      ...paginationArgs(query),
    }),
    prisma.stockAdjustment.count({ where }),
  ]);

  return paginatedResponse(data, total, query);
}

export async function getStockAdjustment(actor: AuthUser, id: string) {
  const adjustment = await findAdjustment(id);
  await getWarehouseForActor(actor, adjustment.warehouseId);
  return adjustment;
}

export async function createStockAdjustment(
  actor: AuthUser,
  input: CreateStockAdjustmentInput,
  ipAddress?: string,
) {
  const warehouse = await getActiveWarehouseForActor(actor, input.warehouseId);

  const adjustment = await prisma.$transaction(async (tx) => {
    const items = await buildItems(tx, warehouse.id, input.items);

    return tx.stockAdjustment.create({
      data: {
        adjustmentNumber: generateDocumentNumber('ADJ'),
        warehouseId: warehouse.id,
        reason: input.reason,
        note: input.note,
        createdBy: actor.id,
        items: { create: items },
      },
      include: adjustmentDetail,
    });
  });

  await recordAudit({
    actorId: actor.id,
    storeId: warehouse.storeId,
    action: 'create',
    module: 'stock-adjustments',
    entityType: 'StockAdjustment',
    entityId: adjustment.id,
    details: { adjustmentNumber: adjustment.adjustmentNumber },
    ipAddress,
  });

  return adjustment;
}

export async function updateStockAdjustment(
  actor: AuthUser,
  id: string,
  input: UpdateStockAdjustmentInput,
  ipAddress?: string,
) {
  const existing = await findAdjustment(id);
  const warehouse = await getWarehouseForActor(actor, existing.warehouseId);

  assertStatus(existing.status, ['DRAFT'], 'Stock adjustment');

  const adjustment = await prisma.$transaction(async (tx) => {
    const claimed = await tx.stockAdjustment.updateMany({
      where: { id, status: 'DRAFT' },
      data: { updatedAt: new Date() },
    });

    if (claimed.count === 0) {
      throw new AppError(
        409,
        'Stock adjustment has already been processed',
        'INVALID_STATUS_TRANSITION',
      );
    }

    if (input.items) {
      const items = await buildItems(tx, existing.warehouseId, input.items);

      await tx.stockAdjustmentItem.deleteMany({ where: { adjustmentId: id } });
      await tx.stockAdjustmentItem.createMany({
        data: items.map((item) => ({ ...item, adjustmentId: id })),
      });
    }

    return tx.stockAdjustment.update({
      where: { id },
      data: {
        ...(input.reason === undefined ? {} : { reason: input.reason }),
        ...(input.note === undefined ? {} : { note: input.note }),
      },
      include: adjustmentDetail,
    });
  });

  await recordAudit({
    actorId: actor.id,
    storeId: warehouse.storeId,
    action: 'update',
    module: 'stock-adjustments',
    entityType: 'StockAdjustment',
    entityId: id,
    details: { fields: Object.keys(input) },
    ipAddress,
  });

  return adjustment;
}

export async function approveStockAdjustment(actor: AuthUser, id: string, ipAddress?: string) {
  const existing = await findAdjustment(id);
  const warehouse = await getWarehouseForActor(actor, existing.warehouseId);

  assertStatus(existing.status, ['DRAFT'], 'Stock adjustment');

  await prisma.$transaction(async (tx) => {
    const claimed = await tx.stockAdjustment.updateMany({
      where: { id, status: 'DRAFT' },
      data: { status: 'APPROVED', approvedBy: actor.id, approvedAt: new Date() },
    });

    if (claimed.count === 0) {
      throw new AppError(
        409,
        'Stock adjustment has already been processed',
        'INVALID_STATUS_TRANSITION',
      );
    }

    const items = await tx.stockAdjustmentItem.findMany({
      where: { adjustmentId: id },
    });

    for (const item of items) {
      if (item.difference.isZero()) {
        continue;
      }

      await moveStock(tx, {
        warehouseId: existing.warehouseId,
        productId: item.productId,
        delta: item.difference,
        type: item.difference.gt(0) ? 'ADJUSTMENT_IN' : 'ADJUSTMENT_OUT',
        referenceType: REFERENCE_STOCK_ADJUSTMENT,
        referenceId: existing.id,
        note: existing.reason,
        createdBy: actor.id,
      });
    }
  });

  await recordAudit({
    actorId: actor.id,
    storeId: warehouse.storeId,
    action: 'approve',
    module: 'stock-adjustments',
    entityType: 'StockAdjustment',
    entityId: id,
    details: { adjustmentNumber: existing.adjustmentNumber },
    ipAddress,
  });

  return findAdjustment(id);
}

export async function cancelStockAdjustment(actor: AuthUser, id: string, ipAddress?: string) {
  const existing = await findAdjustment(id);
  const warehouse = await getWarehouseForActor(actor, existing.warehouseId);

  assertStatus(existing.status, ['DRAFT'], 'Stock adjustment');

  const cancelled = await prisma.stockAdjustment.updateMany({
    where: { id, status: 'DRAFT' },
    data: { status: 'CANCELLED' },
  });

  if (cancelled.count === 0) {
    throw new AppError(
      409,
      'Stock adjustment has already been processed',
      'INVALID_STATUS_TRANSITION',
    );
  }

  await recordAudit({
    actorId: actor.id,
    storeId: warehouse.storeId,
    action: 'cancel',
    module: 'stock-adjustments',
    entityType: 'StockAdjustment',
    entityId: id,
    details: { adjustmentNumber: existing.adjustmentNumber },
    ipAddress,
  });

  return findAdjustment(id);
}
