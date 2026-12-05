import { prisma } from '../../config/prisma.js';
import { Prisma } from '../../generated/prisma/client.js';
import type { AuthUser } from '../../types/auth.js';
import { assertStoreAccess, hasAllStoreAccess, hasPermission } from '../../utils/access.js';
import { AppError } from '../../utils/app-error.js';
import { recordAudit } from '../../utils/audit.js';
import { paginatedResponse, paginationArgs } from '../../utils/pagination.js';
import {
  generateDocumentNumber,
  moveStock,
  productSummary,
  userSummary,
} from '../inventory/inventory.helpers.js';
import type { CreateRefundInput, RefundListQuery } from './refund.schemas.js';

const saleItemRefundDetail = {
  id: true,
  productName: true,
  sku: true,
  quantity: true,
  unitPrice: true,
  lineTotal: true,
  refundedQuantity: true,
  refundedAmount: true,
  trackInventory: true,
} as const;

const refundDetail = {
  sale: {
    select: {
      id: true,
      saleNumber: true,
      storeId: true,
      registerId: true,
      status: true,
      warehouseId: true,
      totalAmount: true,
      paidAmount: true,
      changeAmount: true,
      soldAt: true,
    },
  },
  store: { select: { id: true, name: true, code: true } },
  shift: { select: { id: true, shiftNumber: true, status: true } },
  cashier: { select: userSummary },
  items: {
    include: {
      product: { select: productSummary },
      saleItem: { select: saleItemRefundDetail },
    },
  },
} satisfies Prisma.RefundInclude;

async function findRefund(actor: AuthUser, id: string) {
  const refund = await prisma.refund.findUnique({ where: { id }, include: refundDetail });

  if (!refund) {
    throw new AppError(404, 'Refund not found', 'NOT_FOUND');
  }

  assertStoreAccess(actor, refund.storeId);
  return refund;
}

function assertRefundableSaleStatus(status: string) {
  if (!['COMPLETED', 'PARTIALLY_REFUNDED'].includes(status)) {
    throw new AppError(
      409,
      'Refunds can only be created for completed sales',
      'INVALID_STATUS_TRANSITION',
    );
  }
}

export async function listRefunds(actor: AuthUser, query: RefundListQuery) {
  if (query.storeId) {
    assertStoreAccess(actor, query.storeId);
  }

  const where: Prisma.RefundWhereInput = {
    ...(hasAllStoreAccess(actor) ? {} : { storeId: { in: actor.storeIds } }),
    ...(query.storeId ? { storeId: query.storeId } : {}),
    ...(query.saleId ? { saleId: query.saleId } : {}),
    ...(query.shiftId ? { shiftId: query.shiftId } : {}),
    ...(query.status ? { status: query.status } : {}),
    ...(query.refundFrom || query.refundTo
      ? {
          createdAt: {
            ...(query.refundFrom ? { gte: query.refundFrom } : {}),
            ...(query.refundTo ? { lte: query.refundTo } : {}),
          },
        }
      : {}),
    ...(query.search
      ? {
          OR: [
            { refundNumber: { contains: query.search, mode: 'insensitive' } },
            { reason: { contains: query.search, mode: 'insensitive' } },
            { sale: { is: { saleNumber: { contains: query.search, mode: 'insensitive' } } } },
          ],
        }
      : {}),
  };

  const [data, total] = await Promise.all([
    prisma.refund.findMany({
      where,
      include: refundDetail,
      orderBy: { [query.sortBy]: query.sortOrder } as Prisma.RefundOrderByWithRelationInput,
      ...paginationArgs(query),
    }),
    prisma.refund.count({ where }),
  ]);

  return paginatedResponse(data, total, query);
}

export async function getRefund(actor: AuthUser, id: string) {
  return findRefund(actor, id);
}

export async function createRefund(actor: AuthUser, input: CreateRefundInput, ipAddress?: string) {
  const sale = await prisma.sale.findUnique({
    where: { id: input.saleId },
    include: { items: true },
  });

  if (!sale) {
    throw new AppError(404, 'Sale not found', 'NOT_FOUND');
  }

  assertStoreAccess(actor, sale.storeId);
  assertRefundableSaleStatus(sale.status);

  const shift = await prisma.shift.findFirst({
    where: { registerId: sale.registerId, status: 'OPEN' },
    select: { id: true, cashierId: true },
    orderBy: { openedAt: 'desc' },
  });

  if (!shift) {
    throw new AppError(409, 'An open cashier shift is required', 'NO_OPEN_SHIFT');
  }

  if (shift.cashierId !== actor.id && !hasPermission(actor, 'shifts.manage')) {
    throw new AppError(403, 'You are not the cashier for this open shift', 'FORBIDDEN');
  }

  const saleItemIds = input.items.map((item) => item.saleItemId);

  if (new Set(saleItemIds).size !== saleItemIds.length) {
    throw new AppError(400, 'Duplicate sale items are not allowed', 'DUPLICATE_SALE_ITEM');
  }

  const saleItemById = new Map(sale.items.map((item) => [item.id, item]));

  let refundAmount = new Prisma.Decimal(0);

  const items = input.items.map((item) => {
    const saleItem = saleItemById.get(item.saleItemId);

    if (!saleItem) {
      throw new AppError(400, 'Sale item does not belong to this sale', 'INVALID_SALE_ITEM');
    }

    const outstanding = saleItem.quantity.minus(saleItem.refundedQuantity);

    if (item.quantity.gt(outstanding)) {
      throw new AppError(400, 'Refund quantity exceeds the refundable quantity', 'OVER_REFUND');
    }

    const remainingAmount = saleItem.lineTotal.minus(saleItem.refundedAmount);
    const itemRefund = item.quantity.eq(outstanding)
      ? remainingAmount
      : saleItem.lineTotal.mul(item.quantity).div(saleItem.quantity).toDecimalPlaces(2);

    const capped = itemRefund.gt(remainingAmount) ? remainingAmount : itemRefund;
    refundAmount = refundAmount.plus(capped);

    return {
      saleItemId: saleItem.id,
      productId: saleItem.productId,
      quantity: item.quantity,
      unitPrice: saleItem.unitPrice,
      refundAmount: capped,
      restock: item.restock ?? true,
    };
  });

  const refund = await prisma.refund.create({
    data: {
      refundNumber: generateDocumentNumber('REF'),
      saleId: sale.id,
      storeId: sale.storeId,
      shiftId: shift.id,
      cashierId: actor.id,
      reason: input.reason,
      refundAmount: refundAmount.toDecimalPlaces(2),
      paymentMethod: input.paymentMethod,
      items: { create: items },
    },
    include: refundDetail,
  });

  await recordAudit({
    actorId: actor.id,
    storeId: sale.storeId,
    action: 'create',
    module: 'refunds',
    entityType: 'Refund',
    entityId: refund.id,
    details: {
      refundNumber: refund.refundNumber,
      saleNumber: sale.saleNumber,
      refundAmount: refund.refundAmount.toString(),
    },
    ipAddress,
  });

  return refund;
}

export async function completeRefund(actor: AuthUser, id: string, ipAddress?: string) {
  const existing = await findRefund(actor, id);

  if (existing.status !== 'DRAFT') {
    throw new AppError(409, 'Refund has already been processed', 'INVALID_STATUS_TRANSITION');
  }

  await prisma.$transaction(async (tx) => {
    const claimed = await tx.refund.updateMany({
      where: { id, status: 'DRAFT' },
      data: { status: 'COMPLETED', refundedAt: new Date() },
    });

    if (claimed.count === 0) {
      throw new AppError(409, 'Refund has already been processed', 'INVALID_STATUS_TRANSITION');
    }

    const refund = await tx.refund.findUniqueOrThrow({
      where: { id },
      include: {
        items: { include: { saleItem: true } },
        sale: { select: { id: true, warehouseId: true, saleNumber: true } },
      },
    });

    for (const item of refund.items) {
      const updated = await tx.saleItem.updateMany({
        where: {
          id: item.saleItemId,
          refundedQuantity: { lte: item.saleItem.quantity.minus(item.quantity) },
          refundedAmount: { lte: item.saleItem.lineTotal.minus(item.refundAmount) },
        },
        data: {
          refundedQuantity: { increment: item.quantity },
          refundedAmount: { increment: item.refundAmount },
        },
      });

      if (updated.count === 0) {
        throw new AppError(
          409,
          'Refund quantity or amount exceeds what remains refundable',
          'OVER_REFUND',
        );
      }

      if (item.restock && item.saleItem.trackInventory) {
        await moveStock(tx, {
          warehouseId: refund.sale.warehouseId,
          productId: item.productId,
          delta: item.quantity,
          type: 'SALE_RETURN',
          referenceType: 'REFUND',
          referenceId: refund.id,
          note: refund.reason,
          createdBy: actor.id,
        });
      }
    }

    const saleItems = await tx.saleItem.findMany({
      where: { saleId: refund.saleId },
      select: { quantity: true, refundedQuantity: true },
    });
    const fullyRefunded = saleItems.every((item) => item.refundedQuantity.gte(item.quantity));

    await tx.sale.updateMany({
      where: { id: refund.saleId, status: { in: ['COMPLETED', 'PARTIALLY_REFUNDED'] } },
      data: { status: fullyRefunded ? 'REFUNDED' : 'PARTIALLY_REFUNDED' },
    });

    await allocateRefundToPayments(tx, refund.sale.id, refund.paymentMethod, refund.refundAmount);
  });

  await recordAudit({
    actorId: actor.id,
    storeId: existing.storeId,
    action: 'complete',
    module: 'refunds',
    entityType: 'Refund',
    entityId: id,
    details: { refundNumber: existing.refundNumber },
    ipAddress,
  });

  return findRefund(actor, id);
}

async function allocateRefundToPayments(
  tx: Prisma.TransactionClient,
  saleId: string,
  method: 'CASH' | 'CARD' | 'BANK_TRANSFER' | 'QR_PAYMENT' | 'OTHER',
  amount: Prisma.Decimal,
) {
  const payments = await tx.payment.findMany({
    where: {
      saleId,
      status: { in: ['COMPLETED', 'PARTIALLY_REFUNDED', 'REFUNDED'] },
    },
    orderBy: { createdAt: 'asc' },
  });

  const ordered = [...payments].sort((a, b) => {
    const aMatch = a.method === method ? 0 : 1;
    const bMatch = b.method === method ? 0 : 1;
    return aMatch - bMatch;
  });

  let remaining = amount;

  for (const payment of ordered) {
    if (remaining.lte(0)) {
      break;
    }

    const available = payment.amount.minus(payment.refundedAmount);

    if (available.lte(0)) {
      continue;
    }

    const allocation = available.lt(remaining) ? available : remaining;
    const refundedAmount = payment.refundedAmount.plus(allocation);

    await tx.payment.update({
      where: { id: payment.id },
      data: {
        refundedAmount,
        status: refundedAmount.gte(payment.amount) ? 'REFUNDED' : 'PARTIALLY_REFUNDED',
      },
    });

    remaining = remaining.minus(allocation);
  }

  if (remaining.gt(0)) {
    throw new AppError(
      409,
      'Refund amount exceeds the refundable payments',
      'REFUND_EXCEEDS_PAYMENTS',
    );
  }
}

export async function cancelRefund(actor: AuthUser, id: string, ipAddress?: string) {
  const existing = await findRefund(actor, id);

  if (existing.status !== 'DRAFT') {
    throw new AppError(409, 'Refund has already been processed', 'INVALID_STATUS_TRANSITION');
  }

  const cancelled = await prisma.refund.updateMany({
    where: { id, status: 'DRAFT' },
    data: { status: 'CANCELLED' },
  });

  if (cancelled.count === 0) {
    throw new AppError(409, 'Refund has already been processed', 'INVALID_STATUS_TRANSITION');
  }

  await recordAudit({
    actorId: actor.id,
    storeId: existing.storeId,
    action: 'cancel',
    module: 'refunds',
    entityType: 'Refund',
    entityId: id,
    details: { refundNumber: existing.refundNumber },
    ipAddress,
  });

  return findRefund(actor, id);
}
