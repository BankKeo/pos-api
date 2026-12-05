import { prisma } from '../../config/prisma.js';
import { Prisma } from '../../generated/prisma/client.js';
import type { AuthUser } from '../../types/auth.js';
import { assertStoreAccess, hasAllStoreAccess } from '../../utils/access.js';
import { AppError } from '../../utils/app-error.js';
import { paginationArgs, paginationMeta } from '../../utils/pagination.js';
import { getWarehouseForActor, productSummary } from './inventory.helpers.js';
import type { StockListQuery } from './stock.schemas.js';

const stockDetail = {
  product: {
    select: {
      ...productSummary,
      costPrice: true,
      sellingPrice: true,
      isActive: true,
      isTrackInventory: true,
      unit: { select: { id: true, name: true, abbreviation: true } },
    },
  },
  warehouse: {
    select: { id: true, storeId: true, name: true, code: true, isActive: true },
  },
} satisfies Prisma.StockInclude;

function withAvailable<T extends { quantity: Prisma.Decimal; reservedQuantity: Prisma.Decimal }>(
  stock: T,
) {
  return {
    ...stock,
    availableQuantity: stock.quantity.minus(stock.reservedQuantity),
  };
}

async function resolveThreshold(actor: AuthUser, storeId?: string, explicit?: number) {
  if (explicit !== undefined) {
    return explicit;
  }

  if (storeId) {
    assertStoreAccess(actor, storeId);
  }

  const global = await prisma.globalSetting.findUnique({
    where: { key: 'inventory.lowStockThreshold' },
    select: { value: true },
  });

  let threshold = Number(global?.value ?? 5);

  if (storeId) {
    const store = await prisma.storeSetting.findUnique({
      where: { storeId_key: { storeId, key: 'inventory.lowStockThreshold' } },
      select: { value: true },
    });

    if (store) {
      threshold = Number(store.value);
    }
  }

  return Number.isFinite(threshold) ? threshold : 5;
}

async function listStock(actor: AuthUser, query: StockListQuery, lowStockOnly = false) {
  if (query.warehouseId) {
    await getWarehouseForActor(actor, query.warehouseId);
  }

  if (query.storeId) {
    assertStoreAccess(actor, query.storeId);
  }

  const shouldFilterLowStock = lowStockOnly || query.lowStock === true;
  const threshold = shouldFilterLowStock
    ? await resolveThreshold(actor, query.storeId, query.threshold)
    : undefined;

  const where: Prisma.StockWhereInput = {
    ...(query.productId ? { productId: query.productId } : {}),
    ...(query.warehouseId ? { warehouseId: query.warehouseId } : {}),
    ...(shouldFilterLowStock ? { quantity: { lte: new Prisma.Decimal(threshold ?? 0) } } : {}),
    ...(query.search
      ? {
          OR: [
            { product: { is: { name: { contains: query.search, mode: 'insensitive' } } } },
            { product: { is: { sku: { contains: query.search, mode: 'insensitive' } } } },
            { product: { is: { barcode: { contains: query.search, mode: 'insensitive' } } } },
            { warehouse: { is: { name: { contains: query.search, mode: 'insensitive' } } } },
            { warehouse: { is: { code: { contains: query.search, mode: 'insensitive' } } } },
          ],
        }
      : {}),
    warehouse: {
      is: {
        ...(hasAllStoreAccess(actor) ? {} : { storeId: { in: actor.storeIds } }),
        ...(query.storeId ? { storeId: query.storeId } : {}),
      },
    },
  };

  const [data, total] = await Promise.all([
    prisma.stock.findMany({
      where,
      include: stockDetail,
      orderBy: { [query.sortBy]: query.sortOrder } as Prisma.StockOrderByWithRelationInput,
      ...paginationArgs(query),
    }),
    prisma.stock.count({ where }),
  ]);

  return {
    data: data.map(withAvailable),
    meta: {
      ...paginationMeta(total, query),
      ...(threshold === undefined ? {} : { lowStockThreshold: threshold }),
    },
  };
}

export async function listStockBalances(actor: AuthUser, query: StockListQuery) {
  return listStock(actor, query);
}

export async function listLowStock(actor: AuthUser, query: StockListQuery) {
  return listStock(actor, query, true);
}

export async function listStockByWarehouse(
  actor: AuthUser,
  warehouseId: string,
  query: StockListQuery,
) {
  return listStock(actor, { ...query, warehouseId });
}

export async function getProductStock(actor: AuthUser, productId: string) {
  const product = await prisma.product.findUnique({
    where: { id: productId },
    select: {
      ...productSummary,
      costPrice: true,
      sellingPrice: true,
      isActive: true,
      isTrackInventory: true,
      unit: { select: { id: true, name: true, abbreviation: true } },
    },
  });

  if (!product) {
    throw new AppError(404, 'Product not found', 'NOT_FOUND');
  }

  const stocks = await prisma.stock.findMany({
    where: {
      productId,
      warehouse: {
        is: hasAllStoreAccess(actor) ? {} : { storeId: { in: actor.storeIds } },
      },
    },
    include: stockDetail,
    orderBy: { warehouse: { name: 'asc' } },
  });

  const totals = stocks.reduce(
    (accumulator, stock) => ({
      quantity: accumulator.quantity.plus(stock.quantity),
      reservedQuantity: accumulator.reservedQuantity.plus(stock.reservedQuantity),
    }),
    { quantity: new Prisma.Decimal(0), reservedQuantity: new Prisma.Decimal(0) },
  );

  return {
    product,
    stocks: stocks.map(withAvailable),
    totals: {
      ...totals,
      availableQuantity: totals.quantity.minus(totals.reservedQuantity),
    },
  };
}
