import { prisma } from '../../config/prisma.js';
import type { Prisma } from '../../generated/prisma/client.js';
import type { AuthUser } from '../../types/auth.js';
import { hasAllStoreAccess } from '../../utils/access.js';
import { AppError } from '../../utils/app-error.js';
import { paginatedResponse, paginationArgs } from '../../utils/pagination.js';
import {
  getWarehouseForActor,
  productSummary,
  userSummary,
  warehouseSummary,
} from '../inventory/inventory.helpers.js';
import type { StockMovementListQuery } from './stock-movement.schemas.js';

const movementDetail = {
  product: { select: productSummary },
  warehouse: { select: warehouseSummary },
  user: { select: userSummary },
} satisfies Prisma.StockMovementInclude;

export async function listStockMovements(actor: AuthUser, query: StockMovementListQuery) {
  if (query.warehouseId) {
    await getWarehouseForActor(actor, query.warehouseId);
  }

  const where: Prisma.StockMovementWhereInput = {
    ...(query.warehouseId ? { warehouseId: query.warehouseId } : {}),
    ...(query.productId ? { productId: query.productId } : {}),
    ...(query.type ? { type: query.type } : {}),
    ...(query.referenceType ? { referenceType: query.referenceType } : {}),
    ...(query.referenceId ? { referenceId: query.referenceId } : {}),
    ...(query.createdFrom || query.createdTo
      ? {
          createdAt: {
            ...(query.createdFrom ? { gte: query.createdFrom } : {}),
            ...(query.createdTo ? { lte: query.createdTo } : {}),
          },
        }
      : {}),
    ...(hasAllStoreAccess(actor) ? {} : { warehouse: { is: { storeId: { in: actor.storeIds } } } }),
  };

  const [data, total] = await Promise.all([
    prisma.stockMovement.findMany({
      where,
      include: movementDetail,
      orderBy: { createdAt: query.sortOrder },
      ...paginationArgs(query),
    }),
    prisma.stockMovement.count({ where }),
  ]);

  return paginatedResponse(data, total, query);
}

export async function getStockMovement(actor: AuthUser, id: string) {
  const movement = await prisma.stockMovement.findUnique({
    where: { id },
    include: movementDetail,
  });

  if (!movement) {
    throw new AppError(404, 'Stock movement not found', 'NOT_FOUND');
  }

  await getWarehouseForActor(actor, movement.warehouseId);

  return movement;
}
