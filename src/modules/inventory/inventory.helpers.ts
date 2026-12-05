import { randomUUID } from 'node:crypto';

import { prisma } from '../../config/prisma.js';
import { Prisma } from '../../generated/prisma/client.js';
import type { StockMovementType } from '../../generated/prisma/client.js';
import type { AuthUser } from '../../types/auth.js';
import { canAccessStore } from '../../utils/access.js';
import { AppError } from '../../utils/app-error.js';

export type Transaction = Prisma.TransactionClient;

export const warehouseSummary = {
  id: true,
  storeId: true,
  name: true,
  code: true,
  isDefault: true,
  isActive: true,
} as const;

export const productSummary = {
  id: true,
  name: true,
  sku: true,
  barcode: true,
} as const;

export const userSummary = {
  id: true,
  name: true,
  username: true,
} as const;

export const REFERENCE_STOCK_ADJUSTMENT = 'STOCK_ADJUSTMENT';
export const REFERENCE_GOODS_RECEIPT = 'GOODS_RECEIPT';
export const REFERENCE_STOCK_TRANSFER = 'STOCK_TRANSFER';
export const REFERENCE_STOCK_COUNT = 'STOCK_COUNT';

export function generateDocumentNumber(prefix: string): string {
  const date = new Date().toISOString().slice(0, 10).replaceAll('-', '');
  return `${prefix}-${date}-${randomUUID().slice(0, 8).toUpperCase()}`;
}

export async function getStore(storeId: string) {
  const store = await prisma.store.findUnique({
    where: { id: storeId },
    select: { id: true, name: true, code: true, isActive: true },
  });

  if (!store) {
    throw new AppError(404, 'Store not found', 'NOT_FOUND');
  }

  return store;
}

export async function getWarehouseForActor(actor: AuthUser, warehouseId: string) {
  const warehouse = await prisma.warehouse.findUnique({
    where: { id: warehouseId },
    select: { ...warehouseSummary, store: { select: { id: true, name: true, code: true } } },
  });

  if (!warehouse) {
    throw new AppError(404, 'Warehouse not found', 'NOT_FOUND');
  }

  if (!canAccessStore(actor, warehouse.storeId)) {
    throw new AppError(403, 'You do not have access to this store', 'STORE_ACCESS_DENIED');
  }

  return warehouse;
}

export async function getActiveWarehouseForActor(actor: AuthUser, warehouseId: string) {
  const warehouse = await getWarehouseForActor(actor, warehouseId);

  if (!warehouse.isActive) {
    throw new AppError(400, 'Warehouse is inactive', 'WAREHOUSE_INACTIVE');
  }

  return warehouse;
}

export async function assertWarehouseInStore(warehouseId: string, storeId: string) {
  const warehouse = await prisma.warehouse.findUnique({
    where: { id: warehouseId },
    select: { ...warehouseSummary, storeId: true },
  });

  if (!warehouse) {
    throw new AppError(400, 'Warehouse does not exist', 'INVALID_WAREHOUSE');
  }

  if (warehouse.storeId !== storeId) {
    throw new AppError(400, 'Warehouse does not belong to the store', 'WAREHOUSE_STORE_MISMATCH');
  }

  if (!warehouse.isActive) {
    throw new AppError(400, 'Warehouse is inactive', 'WAREHOUSE_INACTIVE');
  }

  return warehouse;
}

export async function assertTrackedProduct(productId: string) {
  const product = await prisma.product.findUnique({
    where: { id: productId },
    select: {
      id: true,
      name: true,
      sku: true,
      barcode: true,
      costPrice: true,
      isActive: true,
      isTrackInventory: true,
    },
  });

  if (!product) {
    throw new AppError(400, 'Product does not exist', 'INVALID_PRODUCT');
  }

  if (!product.isTrackInventory) {
    throw new AppError(400, 'Product does not track inventory', 'PRODUCT_NOT_TRACKED');
  }

  if (!product.isActive) {
    throw new AppError(400, 'Product is inactive', 'PRODUCT_INACTIVE');
  }

  return product;
}

export async function assertTrackedProducts(productIds: string[]) {
  const uniqueIds = [...new Set(productIds)];

  if (uniqueIds.length !== productIds.length) {
    throw new AppError(400, 'Duplicate products are not allowed', 'DUPLICATE_PRODUCT');
  }

  const products = await prisma.product.findMany({
    where: { id: { in: uniqueIds } },
    select: {
      id: true,
      name: true,
      sku: true,
      barcode: true,
      costPrice: true,
      isActive: true,
      isTrackInventory: true,
    },
  });

  if (products.length !== uniqueIds.length) {
    throw new AppError(400, 'One or more products do not exist', 'INVALID_PRODUCT');
  }

  const inactive = products.find((product) => !product.isActive);
  if (inactive) {
    throw new AppError(400, `Product ${inactive.sku} is inactive`, 'PRODUCT_INACTIVE');
  }

  const untracked = products.find((product) => !product.isTrackInventory);
  if (untracked) {
    throw new AppError(
      400,
      `Product ${untracked.sku} does not track inventory`,
      'PRODUCT_NOT_TRACKED',
    );
  }

  return new Map(products.map((product) => [product.id, product]));
}

export function assertStatus(current: string, allowed: string[], entity: string): void {
  if (!allowed.includes(current)) {
    throw new AppError(
      409,
      `${entity} cannot be modified while it is ${current}`,
      'INVALID_STATUS_TRANSITION',
    );
  }
}

/**
 * Applies a signed quantity change to the stock balance and returns the balance
 * before and after. The UPDATE ... WHERE conditions make the read/write atomic and
 * prevent two concurrent decreases from overselling the same stock row.
 */
export async function applyStockDelta(
  tx: Transaction,
  input: { warehouseId: string; productId: string; delta: Prisma.Decimal },
): Promise<{ before: Prisma.Decimal; after: Prisma.Decimal }> {
  if (input.delta.isZero()) {
    const current = await tx.stock.findUnique({
      where: {
        warehouseId_productId: {
          warehouseId: input.warehouseId,
          productId: input.productId,
        },
      },
      select: { quantity: true },
    });

    const quantity = current?.quantity ?? new Prisma.Decimal(0);
    return { before: quantity, after: quantity };
  }

  const delta = input.delta.toString();

  await tx.$executeRaw`
    INSERT INTO "stocks" ("id", "warehouseId", "productId", "quantity", "reservedQuantity", "createdAt", "updatedAt")
    VALUES (gen_random_uuid(), ${input.warehouseId}::uuid, ${input.productId}::uuid, 0, 0, now(), now())
    ON CONFLICT ("warehouseId", "productId") DO NOTHING
  `;

  const rows = await tx.$queryRaw<Array<{ quantity: Prisma.Decimal }>>`
    UPDATE "stocks"
    SET "quantity" = "quantity" + ${delta}::numeric,
        "updatedAt" = now()
    WHERE "warehouseId" = ${input.warehouseId}::uuid
      AND "productId" = ${input.productId}::uuid
      AND "quantity" + ${delta}::numeric >= 0
      AND "quantity" + ${delta}::numeric - "reservedQuantity" >= 0
    RETURNING "quantity"
  `;

  const afterRaw = rows[0]?.quantity;

  if (afterRaw === undefined) {
    throw new AppError(
      409,
      'Insufficient stock available for this operation',
      'INSUFFICIENT_STOCK',
    );
  }

  const after = new Prisma.Decimal(afterRaw);
  return { before: after.minus(input.delta), after };
}

export async function moveStock(
  tx: Transaction,
  input: {
    warehouseId: string;
    productId: string;
    delta: Prisma.Decimal;
    type: StockMovementType;
    referenceType?: string;
    referenceId?: string;
    note?: string;
    createdBy: string;
  },
): Promise<{ before: Prisma.Decimal; after: Prisma.Decimal }> {
  const { before, after } = await applyStockDelta(tx, {
    warehouseId: input.warehouseId,
    productId: input.productId,
    delta: input.delta,
  });

  if (!input.delta.isZero()) {
    await tx.stockMovement.create({
      data: {
        warehouseId: input.warehouseId,
        productId: input.productId,
        type: input.type,
        quantity: input.delta,
        beforeQuantity: before,
        afterQuantity: after,
        referenceType: input.referenceType,
        referenceId: input.referenceId,
        note: input.note,
        createdBy: input.createdBy,
      },
    });
  }

  return { before, after };
}
