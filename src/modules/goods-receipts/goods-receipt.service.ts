import { prisma } from '../../config/prisma.js';
import type { Prisma } from '../../generated/prisma/client.js';
import type { AuthUser } from '../../types/auth.js';
import { assertStoreAccess, hasAllStoreAccess } from '../../utils/access.js';
import { AppError } from '../../utils/app-error.js';
import { recordAudit } from '../../utils/audit.js';
import { paginatedResponse, paginationArgs } from '../../utils/pagination.js';
import {
  assertStatus,
  assertWarehouseInStore,
  generateDocumentNumber,
  getWarehouseForActor,
  moveStock,
  productSummary,
  REFERENCE_GOODS_RECEIPT,
  userSummary,
  warehouseSummary,
} from '../inventory/inventory.helpers.js';
import type {
  CreateGoodsReceiptInput,
  GoodsReceiptItemInput,
  GoodsReceiptListQuery,
} from './goods-receipt.schemas.js';

const goodsReceiptDetail = {
  purchaseOrder: {
    select: {
      id: true,
      orderNumber: true,
      status: true,
      storeId: true,
      supplierId: true,
      warehouseId: true,
    },
  },
  warehouse: { select: warehouseSummary },
  supplier: { select: { id: true, name: true, code: true } },
  receivedByUser: { select: userSummary },
  items: { include: { product: { select: productSummary } } },
} satisfies Prisma.GoodsReceiptInclude;

async function findGoodsReceipt(id: string) {
  const receipt = await prisma.goodsReceipt.findUnique({
    where: { id },
    include: goodsReceiptDetail,
  });

  if (!receipt) {
    throw new AppError(404, 'Goods receipt not found', 'NOT_FOUND');
  }

  return receipt;
}

function buildReceiptItems(
  purchaseOrderItems: Array<{
    productId: string;
    quantity: Prisma.Decimal;
    receivedQuantity: Prisma.Decimal;
    unitCost: Prisma.Decimal;
  }>,
  items: GoodsReceiptItemInput[],
) {
  const productIds = items.map((item) => item.productId);

  if (new Set(productIds).size !== productIds.length) {
    throw new AppError(400, 'Duplicate products are not allowed', 'DUPLICATE_PRODUCT');
  }

  const orderItemByProduct = new Map(purchaseOrderItems.map((item) => [item.productId, item]));

  return items.map((item) => {
    const orderItem = orderItemByProduct.get(item.productId);

    if (!orderItem) {
      throw new AppError(
        400,
        'One or more products are not part of this purchase order',
        'PRODUCT_NOT_IN_ORDER',
      );
    }

    const outstanding = orderItem.quantity.minus(orderItem.receivedQuantity);

    if (item.receivedQuantity.gt(outstanding)) {
      throw new AppError(
        409,
        'Received quantity exceeds the outstanding quantity of the purchase order',
        'OVER_RECEIPT',
      );
    }

    return {
      productId: item.productId,
      orderedQuantity: orderItem.quantity,
      receivedQuantity: item.receivedQuantity,
      unitCost: item.unitCost ?? orderItem.unitCost,
    };
  });
}

export async function listGoodsReceipts(actor: AuthUser, query: GoodsReceiptListQuery) {
  if (query.warehouseId) {
    await getWarehouseForActor(actor, query.warehouseId);
  }

  const where: Prisma.GoodsReceiptWhereInput = {
    ...(query.purchaseOrderId ? { purchaseOrderId: query.purchaseOrderId } : {}),
    ...(query.warehouseId ? { warehouseId: query.warehouseId } : {}),
    ...(query.supplierId ? { supplierId: query.supplierId } : {}),
    ...(query.status ? { status: query.status } : {}),
    ...(query.receiptFrom || query.receiptTo
      ? {
          receiptDate: {
            ...(query.receiptFrom ? { gte: query.receiptFrom } : {}),
            ...(query.receiptTo ? { lte: query.receiptTo } : {}),
          },
        }
      : {}),
    ...(hasAllStoreAccess(actor)
      ? {}
      : { purchaseOrder: { is: { storeId: { in: actor.storeIds } } } }),
    ...(query.search
      ? {
          OR: [
            { receiptNumber: { contains: query.search, mode: 'insensitive' } },
            { note: { contains: query.search, mode: 'insensitive' } },
            {
              purchaseOrder: {
                is: { orderNumber: { contains: query.search, mode: 'insensitive' } },
              },
            },
          ],
        }
      : {}),
  };

  const [data, total] = await Promise.all([
    prisma.goodsReceipt.findMany({
      where,
      include: goodsReceiptDetail,
      orderBy: {
        [query.sortBy]: query.sortOrder,
      } as Prisma.GoodsReceiptOrderByWithRelationInput,
      ...paginationArgs(query),
    }),
    prisma.goodsReceipt.count({ where }),
  ]);

  return paginatedResponse(data, total, query);
}

export async function getGoodsReceipt(actor: AuthUser, id: string) {
  const receipt = await findGoodsReceipt(id);
  assertStoreAccess(actor, receipt.purchaseOrder.storeId);
  return receipt;
}

export async function createGoodsReceipt(
  actor: AuthUser,
  input: CreateGoodsReceiptInput,
  ipAddress?: string,
) {
  const order = await prisma.purchaseOrder.findUnique({
    where: { id: input.purchaseOrderId },
    include: { items: true },
  });

  if (!order) {
    throw new AppError(404, 'Purchase order not found', 'NOT_FOUND');
  }

  assertStoreAccess(actor, order.storeId);
  assertStatus(order.status, ['APPROVED', 'PARTIALLY_RECEIVED'], 'Purchase order');

  const warehouse = await assertWarehouseInStore(
    input.warehouseId ?? order.warehouseId,
    order.storeId,
  );

  const items = buildReceiptItems(order.items, input.items);

  const receipt = await prisma.goodsReceipt.create({
    data: {
      receiptNumber: generateDocumentNumber('GR'),
      purchaseOrderId: order.id,
      warehouseId: warehouse.id,
      supplierId: order.supplierId,
      receiptDate: input.receiptDate ?? new Date(),
      note: input.note,
      receivedBy: actor.id,
      items: { create: items },
    },
    include: goodsReceiptDetail,
  });

  await recordAudit({
    actorId: actor.id,
    storeId: order.storeId,
    action: 'create',
    module: 'goods-receipts',
    entityType: 'GoodsReceipt',
    entityId: receipt.id,
    details: { receiptNumber: receipt.receiptNumber, purchaseOrder: order.orderNumber },
    ipAddress,
  });

  return receipt;
}

export async function completeGoodsReceipt(actor: AuthUser, id: string, ipAddress?: string) {
  const existing = await findGoodsReceipt(id);
  assertStoreAccess(actor, existing.purchaseOrder.storeId);
  assertStatus(existing.status, ['DRAFT'], 'Goods receipt');

  await prisma.$transaction(async (tx) => {
    const claimed = await tx.goodsReceipt.updateMany({
      where: { id, status: 'DRAFT' },
      data: { status: 'COMPLETED' },
    });

    if (claimed.count === 0) {
      throw new AppError(
        409,
        'Goods receipt has already been processed',
        'INVALID_STATUS_TRANSITION',
      );
    }

    const order = await tx.purchaseOrder.findUnique({
      where: { id: existing.purchaseOrderId },
      select: { status: true },
    });

    if (!order || !['APPROVED', 'PARTIALLY_RECEIVED'].includes(order.status)) {
      throw new AppError(
        409,
        'Purchase order is not open for receiving',
        'INVALID_STATUS_TRANSITION',
      );
    }

    for (const item of existing.items) {
      const orderItem = await tx.purchaseOrderItem.findUnique({
        where: {
          purchaseOrderId_productId: {
            purchaseOrderId: existing.purchaseOrderId,
            productId: item.productId,
          },
        },
      });

      if (!orderItem) {
        throw new AppError(409, 'Purchase order item no longer exists', 'INVALID_PURCHASE_ORDER');
      }

      const outstanding = orderItem.quantity.minus(orderItem.receivedQuantity);

      if (item.receivedQuantity.gt(outstanding)) {
        throw new AppError(
          409,
          'Received quantity exceeds the outstanding quantity of the purchase order',
          'OVER_RECEIPT',
        );
      }

      const updated = await tx.purchaseOrderItem.updateMany({
        where: {
          id: orderItem.id,
          receivedQuantity: { lte: orderItem.quantity.minus(item.receivedQuantity) },
        },
        data: { receivedQuantity: { increment: item.receivedQuantity } },
      });

      if (updated.count === 0) {
        throw new AppError(
          409,
          'Purchase order was updated concurrently, please retry',
          'CONCURRENT_UPDATE',
        );
      }

      await moveStock(tx, {
        warehouseId: existing.warehouseId,
        productId: item.productId,
        delta: item.receivedQuantity,
        type: 'PURCHASE',
        referenceType: REFERENCE_GOODS_RECEIPT,
        referenceId: existing.id,
        note: existing.note ?? undefined,
        createdBy: actor.id,
      });
    }

    const orderItems = await tx.purchaseOrderItem.findMany({
      where: { purchaseOrderId: existing.purchaseOrderId },
      select: { quantity: true, receivedQuantity: true },
    });

    const fullyReceived = orderItems.every((item) => item.receivedQuantity.gte(item.quantity));

    const orderUpdated = await tx.purchaseOrder.updateMany({
      where: {
        id: existing.purchaseOrderId,
        status: { in: ['APPROVED', 'PARTIALLY_RECEIVED'] },
      },
      data: { status: fullyReceived ? 'RECEIVED' : 'PARTIALLY_RECEIVED' },
    });

    if (orderUpdated.count === 0) {
      throw new AppError(
        409,
        'Purchase order was updated concurrently, please retry',
        'CONCURRENT_UPDATE',
      );
    }
  });

  await recordAudit({
    actorId: actor.id,
    storeId: existing.purchaseOrder.storeId,
    action: 'complete',
    module: 'goods-receipts',
    entityType: 'GoodsReceipt',
    entityId: id,
    details: { receiptNumber: existing.receiptNumber },
    ipAddress,
  });

  return findGoodsReceipt(id);
}
