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
  REFERENCE_STOCK_TRANSFER,
  userSummary,
  warehouseSummary,
} from '../inventory/inventory.helpers.js';
import type { CreateStockTransferInput, StockTransferListQuery } from './stock-transfer.schemas.js';

const stockTransferDetail = {
  fromWarehouse: { select: warehouseSummary },
  toWarehouse: { select: warehouseSummary },
  createdByUser: { select: userSummary },
  approvedByUser: { select: userSummary },
  items: { include: { product: { select: productSummary } } },
} satisfies Prisma.StockTransferInclude;

async function findTransfer(id: string) {
  const transfer = await prisma.stockTransfer.findUnique({
    where: { id },
    include: stockTransferDetail,
  });

  if (!transfer) {
    throw new AppError(404, 'Stock transfer not found', 'NOT_FOUND');
  }

  return transfer;
}

async function assertTransferAccess(
  actor: AuthUser,
  transfer: { fromWarehouseId: string; toWarehouseId: string },
) {
  await getWarehouseForActor(actor, transfer.fromWarehouseId);
  await getWarehouseForActor(actor, transfer.toWarehouseId);
}

export async function listStockTransfers(actor: AuthUser, query: StockTransferListQuery) {
  if (query.fromWarehouseId) {
    await getWarehouseForActor(actor, query.fromWarehouseId);
  }

  if (query.toWarehouseId) {
    await getWarehouseForActor(actor, query.toWarehouseId);
  }

  const conditions: Prisma.StockTransferWhereInput[] = [];

  if (!hasAllStoreAccess(actor)) {
    conditions.push({
      OR: [
        { fromWarehouse: { is: { storeId: { in: actor.storeIds } } } },
        { toWarehouse: { is: { storeId: { in: actor.storeIds } } } },
      ],
    });
  }

  if (query.search) {
    conditions.push({
      OR: [
        { transferNumber: { contains: query.search, mode: 'insensitive' } },
        { note: { contains: query.search, mode: 'insensitive' } },
      ],
    });
  }

  const where: Prisma.StockTransferWhereInput = {
    ...(query.fromWarehouseId ? { fromWarehouseId: query.fromWarehouseId } : {}),
    ...(query.toWarehouseId ? { toWarehouseId: query.toWarehouseId } : {}),
    ...(query.status ? { status: query.status } : {}),
    ...(conditions.length > 0 ? { AND: conditions } : {}),
  };

  const [data, total] = await Promise.all([
    prisma.stockTransfer.findMany({
      where,
      include: stockTransferDetail,
      orderBy: {
        [query.sortBy]: query.sortOrder,
      } as Prisma.StockTransferOrderByWithRelationInput,
      ...paginationArgs(query),
    }),
    prisma.stockTransfer.count({ where }),
  ]);

  return paginatedResponse(data, total, query);
}

export async function getStockTransfer(actor: AuthUser, id: string) {
  const transfer = await findTransfer(id);
  await assertTransferAccess(actor, transfer);
  return transfer;
}

export async function createStockTransfer(
  actor: AuthUser,
  input: CreateStockTransferInput,
  ipAddress?: string,
) {
  if (input.fromWarehouseId === input.toWarehouseId) {
    throw new AppError(
      400,
      'Source and destination warehouses must be different',
      'INVALID_TRANSFER_WAREHOUSES',
    );
  }

  const fromWarehouse = await getActiveWarehouseForActor(actor, input.fromWarehouseId);
  const toWarehouse = await getActiveWarehouseForActor(actor, input.toWarehouseId);

  const products = await assertTrackedProducts(input.items.map((item) => item.productId));

  const stocks = await prisma.stock.findMany({
    where: {
      warehouseId: fromWarehouse.id,
      productId: { in: input.items.map((item) => item.productId) },
    },
    select: { productId: true, quantity: true, reservedQuantity: true },
  });
  const availableByProduct = new Map(
    stocks.map((stock) => [stock.productId, stock.quantity.minus(stock.reservedQuantity)]),
  );

  for (const item of input.items) {
    const available = availableByProduct.get(item.productId) ?? new Prisma.Decimal(0);

    if (item.quantity.gt(available)) {
      const product = products.get(item.productId)!;
      throw new AppError(
        409,
        `Insufficient stock for product ${product.sku} in the source warehouse`,
        'INSUFFICIENT_STOCK',
      );
    }
  }

  const transfer = await prisma.stockTransfer.create({
    data: {
      transferNumber: generateDocumentNumber('TRF'),
      fromWarehouseId: fromWarehouse.id,
      toWarehouseId: toWarehouse.id,
      transferDate: input.transferDate ?? new Date(),
      note: input.note,
      createdBy: actor.id,
      items: {
        create: input.items.map((item) => ({
          productId: item.productId,
          quantity: item.quantity,
        })),
      },
    },
    include: stockTransferDetail,
  });

  await recordAudit({
    actorId: actor.id,
    storeId: fromWarehouse.storeId,
    action: 'create',
    module: 'stock-transfers',
    entityType: 'StockTransfer',
    entityId: transfer.id,
    details: {
      transferNumber: transfer.transferNumber,
      toWarehouseId: toWarehouse.id,
    },
    ipAddress,
  });

  return transfer;
}

export async function approveStockTransfer(actor: AuthUser, id: string, ipAddress?: string) {
  const existing = await findTransfer(id);
  await assertTransferAccess(actor, existing);
  assertStatus(existing.status, ['DRAFT'], 'Stock transfer');

  const approved = await prisma.stockTransfer.updateMany({
    where: { id, status: 'DRAFT' },
    data: { status: 'APPROVED', approvedBy: actor.id },
  });

  if (approved.count === 0) {
    throw new AppError(
      409,
      'Stock transfer has already been processed',
      'INVALID_STATUS_TRANSITION',
    );
  }

  await recordAudit({
    actorId: actor.id,
    storeId: existing.fromWarehouse.storeId,
    action: 'approve',
    module: 'stock-transfers',
    entityType: 'StockTransfer',
    entityId: id,
    details: { transferNumber: existing.transferNumber },
    ipAddress,
  });

  return findTransfer(id);
}

export async function completeStockTransfer(actor: AuthUser, id: string, ipAddress?: string) {
  const existing = await findTransfer(id);
  await assertTransferAccess(actor, existing);
  assertStatus(existing.status, ['APPROVED'], 'Stock transfer');

  await prisma.$transaction(async (tx) => {
    const claimed = await tx.stockTransfer.updateMany({
      where: { id, status: 'APPROVED' },
      data: { status: 'COMPLETED' },
    });

    if (claimed.count === 0) {
      throw new AppError(
        409,
        'Stock transfer has already been processed',
        'INVALID_STATUS_TRANSITION',
      );
    }

    for (const item of existing.items) {
      await moveStock(tx, {
        warehouseId: existing.fromWarehouseId,
        productId: item.productId,
        delta: item.quantity.negated(),
        type: 'TRANSFER_OUT',
        referenceType: REFERENCE_STOCK_TRANSFER,
        referenceId: existing.id,
        note: existing.note ?? undefined,
        createdBy: actor.id,
      });

      await moveStock(tx, {
        warehouseId: existing.toWarehouseId,
        productId: item.productId,
        delta: item.quantity,
        type: 'TRANSFER_IN',
        referenceType: REFERENCE_STOCK_TRANSFER,
        referenceId: existing.id,
        note: existing.note ?? undefined,
        createdBy: actor.id,
      });
    }
  });

  await recordAudit({
    actorId: actor.id,
    storeId: existing.fromWarehouse.storeId,
    action: 'complete',
    module: 'stock-transfers',
    entityType: 'StockTransfer',
    entityId: id,
    details: { transferNumber: existing.transferNumber },
    ipAddress,
  });

  return findTransfer(id);
}

export async function cancelStockTransfer(actor: AuthUser, id: string, ipAddress?: string) {
  const existing = await findTransfer(id);
  await assertTransferAccess(actor, existing);
  assertStatus(existing.status, ['DRAFT', 'APPROVED'], 'Stock transfer');

  const cancelled = await prisma.stockTransfer.updateMany({
    where: { id, status: { in: ['DRAFT', 'APPROVED'] } },
    data: { status: 'CANCELLED' },
  });

  if (cancelled.count === 0) {
    throw new AppError(
      409,
      'Stock transfer has already been processed',
      'INVALID_STATUS_TRANSITION',
    );
  }

  await recordAudit({
    actorId: actor.id,
    storeId: existing.fromWarehouse.storeId,
    action: 'cancel',
    module: 'stock-transfers',
    entityType: 'StockTransfer',
    entityId: id,
    details: { transferNumber: existing.transferNumber },
    ipAddress,
  });

  return findTransfer(id);
}
