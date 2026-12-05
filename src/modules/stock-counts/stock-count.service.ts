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
  REFERENCE_STOCK_COUNT,
  userSummary,
  warehouseSummary,
  type Transaction,
} from '../inventory/inventory.helpers.js';
import type {
  CreateStockCountInput,
  StockCountItemCreateInput,
  StockCountItemUpdateInput,
  StockCountListQuery,
  UpdateStockCountInput,
} from './stock-count.schemas.js';

const stockCountDetail = {
  warehouse: { select: warehouseSummary },
  createdByUser: { select: userSummary },
  approvedByUser: { select: userSummary },
  items: {
    include: { product: { select: productSummary } },
    orderBy: { productId: 'asc' },
  },
} satisfies Prisma.StockCountInclude;

function differenceOf(countedQuantity: Prisma.Decimal | null, systemQuantity: Prisma.Decimal) {
  return countedQuantity === null ? null : countedQuantity.minus(systemQuantity);
}

async function buildCreateItems(
  tx: Transaction,
  warehouseId: string,
  items?: StockCountItemCreateInput[],
) {
  if (!items || items.length === 0) {
    const stocks = await tx.stock.findMany({
      where: { warehouseId },
      select: { productId: true, quantity: true },
      orderBy: { productId: 'asc' },
    });

    return stocks.map((stock) => ({
      productId: stock.productId,
      systemQuantity: stock.quantity,
      countedQuantity: null,
      difference: null,
    }));
  }

  const productIds = items.map((item) => item.productId);

  if (new Set(productIds).size !== productIds.length) {
    throw new AppError(400, 'Duplicate products are not allowed', 'DUPLICATE_PRODUCT');
  }

  await assertTrackedProducts(productIds);

  const stocks = await tx.stock.findMany({
    where: { warehouseId, productId: { in: productIds } },
    select: { productId: true, quantity: true },
  });
  const systemQuantities = new Map(stocks.map((stock) => [stock.productId, stock.quantity]));

  return items.map((item) => {
    const systemQuantity = systemQuantities.get(item.productId) ?? new Prisma.Decimal(0);
    const countedQuantity = item.countedQuantity ?? null;

    return {
      productId: item.productId,
      systemQuantity,
      countedQuantity,
      difference: differenceOf(countedQuantity, systemQuantity),
    };
  });
}

async function findStockCount(id: string) {
  const count = await prisma.stockCount.findUnique({
    where: { id },
    include: stockCountDetail,
  });

  if (!count) {
    throw new AppError(404, 'Stock count not found', 'NOT_FOUND');
  }

  return count;
}

export async function listStockCounts(actor: AuthUser, query: StockCountListQuery) {
  if (query.warehouseId) {
    await getWarehouseForActor(actor, query.warehouseId);
  }

  const where: Prisma.StockCountWhereInput = {
    ...(query.warehouseId ? { warehouseId: query.warehouseId } : {}),
    ...(query.status ? { status: query.status } : {}),
    ...(query.countFrom || query.countTo
      ? {
          countDate: {
            ...(query.countFrom ? { gte: query.countFrom } : {}),
            ...(query.countTo ? { lte: query.countTo } : {}),
          },
        }
      : {}),
    ...(hasAllStoreAccess(actor) ? {} : { warehouse: { is: { storeId: { in: actor.storeIds } } } }),
    ...(query.search
      ? {
          OR: [
            { countNumber: { contains: query.search, mode: 'insensitive' } },
            { note: { contains: query.search, mode: 'insensitive' } },
          ],
        }
      : {}),
  };

  const [data, total] = await Promise.all([
    prisma.stockCount.findMany({
      where,
      include: stockCountDetail,
      orderBy: { [query.sortBy]: query.sortOrder } as Prisma.StockCountOrderByWithRelationInput,
      ...paginationArgs(query),
    }),
    prisma.stockCount.count({ where }),
  ]);

  return paginatedResponse(data, total, query);
}

export async function getStockCount(actor: AuthUser, id: string) {
  const count = await findStockCount(id);
  await getWarehouseForActor(actor, count.warehouseId);
  return count;
}

export async function createStockCount(
  actor: AuthUser,
  input: CreateStockCountInput,
  ipAddress?: string,
) {
  const warehouse = await getActiveWarehouseForActor(actor, input.warehouseId);

  const count = await prisma.$transaction(async (tx) => {
    const items = await buildCreateItems(tx, warehouse.id, input.items);

    return tx.stockCount.create({
      data: {
        countNumber: generateDocumentNumber('CNT'),
        warehouseId: warehouse.id,
        status: input.status ?? 'IN_PROGRESS',
        countDate: input.countDate ?? new Date(),
        note: input.note,
        createdBy: actor.id,
        items: { create: items },
      },
      include: stockCountDetail,
    });
  });

  await recordAudit({
    actorId: actor.id,
    storeId: warehouse.storeId,
    action: 'create',
    module: 'stock-counts',
    entityType: 'StockCount',
    entityId: count.id,
    details: { countNumber: count.countNumber },
    ipAddress,
  });

  return count;
}

export async function updateStockCount(
  actor: AuthUser,
  id: string,
  input: UpdateStockCountInput,
  ipAddress?: string,
) {
  const existing = await findStockCount(id);
  const warehouse = await getWarehouseForActor(actor, existing.warehouseId);

  assertStatus(existing.status, ['DRAFT', 'IN_PROGRESS'], 'Stock count');

  if (input.items) {
    await assertTrackedProducts(input.items.map((item) => item.productId));
  }

  const count = await prisma.$transaction(async (tx) => {
    const claimed = await tx.stockCount.updateMany({
      where: { id, status: { in: ['DRAFT', 'IN_PROGRESS'] } },
      data: { updatedAt: new Date() },
    });

    if (claimed.count === 0) {
      throw new AppError(
        409,
        'Stock count has already been processed',
        'INVALID_STATUS_TRANSITION',
      );
    }

    if (input.items) {
      await applyCountedQuantities(tx, id, existing.warehouseId, input.items);
    }

    return tx.stockCount.update({
      where: { id },
      data: {
        ...(input.countDate ? { countDate: input.countDate } : {}),
        ...(input.note === undefined ? {} : { note: input.note }),
        ...(input.status ? { status: input.status } : {}),
      },
      include: stockCountDetail,
    });
  });

  await recordAudit({
    actorId: actor.id,
    storeId: warehouse.storeId,
    action: 'update',
    module: 'stock-counts',
    entityType: 'StockCount',
    entityId: id,
    details: { fields: Object.keys(input) },
    ipAddress,
  });

  return count;
}

async function applyCountedQuantities(
  tx: Transaction,
  stockCountId: string,
  warehouseId: string,
  items: StockCountItemUpdateInput[],
) {
  const existingItems = await tx.stockCountItem.findMany({
    where: { stockCountId },
    select: { id: true, productId: true, systemQuantity: true },
  });
  const existingByProduct = new Map(existingItems.map((item) => [item.productId, item]));

  const newProductIds = items
    .filter((item) => !existingByProduct.has(item.productId))
    .map((item) => item.productId);

  const stocks = newProductIds.length
    ? await tx.stock.findMany({
        where: { warehouseId, productId: { in: newProductIds } },
        select: { productId: true, quantity: true },
      })
    : [];
  const systemQuantities = new Map(stocks.map((stock) => [stock.productId, stock.quantity]));

  for (const item of items) {
    const existingItem = existingByProduct.get(item.productId);

    if (existingItem) {
      await tx.stockCountItem.update({
        where: { id: existingItem.id },
        data: {
          countedQuantity: item.countedQuantity,
          difference: differenceOf(item.countedQuantity, existingItem.systemQuantity),
        },
      });
      continue;
    }

    const systemQuantity = systemQuantities.get(item.productId) ?? new Prisma.Decimal(0);

    await tx.stockCountItem.create({
      data: {
        stockCountId,
        productId: item.productId,
        systemQuantity,
        countedQuantity: item.countedQuantity,
        difference: differenceOf(item.countedQuantity, systemQuantity),
      },
    });
  }
}

export async function approveStockCount(actor: AuthUser, id: string, ipAddress?: string) {
  const existing = await findStockCount(id);
  const warehouse = await getWarehouseForActor(actor, existing.warehouseId);

  assertStatus(existing.status, ['DRAFT', 'IN_PROGRESS'], 'Stock count');

  await prisma.$transaction(async (tx) => {
    const claimed = await tx.stockCount.updateMany({
      where: { id, status: { in: ['DRAFT', 'IN_PROGRESS'] } },
      data: { status: 'COMPLETED', approvedBy: actor.id },
    });

    if (claimed.count === 0) {
      throw new AppError(
        409,
        'Stock count has already been processed',
        'INVALID_STATUS_TRANSITION',
      );
    }

    const items = await tx.stockCountItem.findMany({
      where: { stockCountId: id, countedQuantity: { not: null } },
    });

    if (items.length === 0) {
      throw new AppError(
        409,
        'No counted quantities have been recorded for this stock count',
        'NOTHING_COUNTED',
      );
    }

    for (const item of items) {
      const difference = item.difference ?? new Prisma.Decimal(0);

      if (difference.isZero()) {
        continue;
      }

      await moveStock(tx, {
        warehouseId: existing.warehouseId,
        productId: item.productId,
        delta: difference,
        type: 'STOCK_COUNT',
        referenceType: REFERENCE_STOCK_COUNT,
        referenceId: existing.id,
        note: existing.note ?? undefined,
        createdBy: actor.id,
      });
    }
  });

  await recordAudit({
    actorId: actor.id,
    storeId: warehouse.storeId,
    action: 'approve',
    module: 'stock-counts',
    entityType: 'StockCount',
    entityId: id,
    details: { countNumber: existing.countNumber },
    ipAddress,
  });

  return findStockCount(id);
}

export async function cancelStockCount(actor: AuthUser, id: string, ipAddress?: string) {
  const existing = await findStockCount(id);
  const warehouse = await getWarehouseForActor(actor, existing.warehouseId);

  assertStatus(existing.status, ['DRAFT', 'IN_PROGRESS'], 'Stock count');

  const cancelled = await prisma.stockCount.updateMany({
    where: { id, status: { in: ['DRAFT', 'IN_PROGRESS'] } },
    data: { status: 'CANCELLED' },
  });

  if (cancelled.count === 0) {
    throw new AppError(409, 'Stock count has already been processed', 'INVALID_STATUS_TRANSITION');
  }

  await recordAudit({
    actorId: actor.id,
    storeId: warehouse.storeId,
    action: 'cancel',
    module: 'stock-counts',
    entityType: 'StockCount',
    entityId: id,
    details: { countNumber: existing.countNumber },
    ipAddress,
  });

  return findStockCount(id);
}
