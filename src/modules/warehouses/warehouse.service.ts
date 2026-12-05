import { prisma } from '../../config/prisma.js';
import type { Prisma } from '../../generated/prisma/client.js';
import type { AuthUser } from '../../types/auth.js';
import { assertStoreAccess, hasAllStoreAccess } from '../../utils/access.js';
import { AppError } from '../../utils/app-error.js';
import { recordAudit } from '../../utils/audit.js';
import { paginatedResponse, paginationArgs } from '../../utils/pagination.js';
import { getStore, getWarehouseForActor } from '../inventory/inventory.helpers.js';
import type {
  CreateWarehouseInput,
  UpdateWarehouseInput,
  WarehouseListQuery,
} from './warehouse.schemas.js';

const warehouseDetail = {
  store: { select: { id: true, name: true, code: true } },
  _count: { select: { stocks: true, stockMovements: true } },
} satisfies Prisma.WarehouseInclude;

export async function listWarehouses(actor: AuthUser, query: WarehouseListQuery) {
  if (query.storeId) {
    assertStoreAccess(actor, query.storeId);
  }

  const where: Prisma.WarehouseWhereInput = {
    ...(hasAllStoreAccess(actor) ? {} : { storeId: { in: actor.storeIds } }),
    ...(query.storeId ? { storeId: query.storeId } : {}),
    ...(query.isActive === undefined ? {} : { isActive: query.isActive }),
    ...(query.isDefault === undefined ? {} : { isDefault: query.isDefault }),
    ...(query.search
      ? {
          OR: [
            { name: { contains: query.search, mode: 'insensitive' } },
            { code: { contains: query.search, mode: 'insensitive' } },
            { address: { contains: query.search, mode: 'insensitive' } },
          ],
        }
      : {}),
  };

  const [data, total] = await Promise.all([
    prisma.warehouse.findMany({
      where,
      include: warehouseDetail,
      orderBy: { [query.sortBy]: query.sortOrder } as Prisma.WarehouseOrderByWithRelationInput,
      ...paginationArgs(query),
    }),
    prisma.warehouse.count({ where }),
  ]);

  return paginatedResponse(data, total, query);
}

export async function getWarehouse(actor: AuthUser, id: string) {
  await getWarehouseForActor(actor, id);

  const warehouse = await prisma.warehouse.findUnique({
    where: { id },
    include: warehouseDetail,
  });

  if (!warehouse) {
    throw new AppError(404, 'Warehouse not found', 'NOT_FOUND');
  }

  return warehouse;
}

export async function createWarehouse(
  actor: AuthUser,
  input: CreateWarehouseInput,
  ipAddress?: string,
) {
  assertStoreAccess(actor, input.storeId);

  const store = await getStore(input.storeId);

  if (!store.isActive) {
    throw new AppError(400, 'Store is inactive', 'STORE_INACTIVE');
  }

  const warehouse = await prisma.$transaction(async (tx) => {
    const [existingCount, defaultCount] = await Promise.all([
      tx.warehouse.count({ where: { storeId: input.storeId } }),
      tx.warehouse.count({ where: { storeId: input.storeId, isDefault: true } }),
    ]);
    const isDefault = input.isDefault ?? (existingCount === 0 || defaultCount === 0);

    if (isDefault) {
      await tx.warehouse.updateMany({
        where: { storeId: input.storeId, isDefault: true },
        data: { isDefault: false },
      });
    }

    return tx.warehouse.create({
      data: {
        storeId: input.storeId,
        name: input.name,
        code: input.code,
        description: input.description,
        address: input.address,
        isDefault,
        isActive: input.isActive ?? true,
      },
      include: warehouseDetail,
    });
  });

  await recordAudit({
    actorId: actor.id,
    storeId: warehouse.storeId,
    action: 'create',
    module: 'warehouses',
    entityType: 'Warehouse',
    entityId: warehouse.id,
    details: { code: warehouse.code, isDefault: warehouse.isDefault },
    ipAddress,
  });

  return warehouse;
}

export async function updateWarehouse(
  actor: AuthUser,
  id: string,
  input: UpdateWarehouseInput,
  ipAddress?: string,
) {
  const existing = await getWarehouseForActor(actor, id);

  const warehouse = await prisma.$transaction(async (tx) => {
    if (input.isDefault === true) {
      await tx.warehouse.updateMany({
        where: { storeId: existing.storeId, isDefault: true, NOT: { id } },
        data: { isDefault: false },
      });
    }

    return tx.warehouse.update({
      where: { id },
      data: input,
      include: warehouseDetail,
    });
  });

  await recordAudit({
    actorId: actor.id,
    storeId: warehouse.storeId,
    action: 'update',
    module: 'warehouses',
    entityType: 'Warehouse',
    entityId: id,
    details: { fields: Object.keys(input) },
    ipAddress,
  });

  return warehouse;
}

export async function setWarehouseActive(
  actor: AuthUser,
  id: string,
  isActive: boolean,
  ipAddress?: string,
) {
  const existing = await getWarehouseForActor(actor, id);

  if (!isActive && existing.isDefault) {
    throw new AppError(
      409,
      'Assign another default warehouse before deactivating this one',
      'DEFAULT_WAREHOUSE',
    );
  }

  const warehouse = await prisma.warehouse.update({
    where: { id },
    data: { isActive },
    include: warehouseDetail,
  });

  await recordAudit({
    actorId: actor.id,
    storeId: warehouse.storeId,
    action: isActive ? 'activate' : 'deactivate',
    module: 'warehouses',
    entityType: 'Warehouse',
    entityId: id,
    ipAddress,
  });

  return warehouse;
}

export async function deleteWarehouse(actor: AuthUser, id: string, ipAddress?: string) {
  const warehouse = await getWarehouseForActor(actor, id);

  const [stocks, movements, adjustments, orders, receipts, transfersFrom, transfersTo, counts] =
    await Promise.all([
      prisma.stock.count({ where: { warehouseId: id } }),
      prisma.stockMovement.count({ where: { warehouseId: id } }),
      prisma.stockAdjustment.count({ where: { warehouseId: id } }),
      prisma.purchaseOrder.count({ where: { warehouseId: id } }),
      prisma.goodsReceipt.count({ where: { warehouseId: id } }),
      prisma.stockTransfer.count({ where: { fromWarehouseId: id } }),
      prisma.stockTransfer.count({ where: { toWarehouseId: id } }),
      prisma.stockCount.count({ where: { warehouseId: id } }),
    ]);

  const inUse =
    stocks + movements + adjustments + orders + receipts + transfersFrom + transfersTo + counts;

  if (inUse > 0) {
    throw new AppError(
      409,
      'Warehouse has stock or transaction history. Deactivate it instead of deleting it.',
      'WAREHOUSE_IN_USE',
    );
  }

  await prisma.warehouse.delete({ where: { id } });

  await recordAudit({
    actorId: actor.id,
    storeId: warehouse.storeId,
    action: 'delete',
    module: 'warehouses',
    entityType: 'Warehouse',
    entityId: id,
    details: { code: warehouse.code },
    ipAddress,
  });
}
