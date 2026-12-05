import { prisma } from '../../config/prisma.js';
import { Prisma } from '../../generated/prisma/client.js';
import type { AuthUser } from '../../types/auth.js';
import { assertStoreAccess, hasAllStoreAccess, hasPermission } from '../../utils/access.js';
import { AppError } from '../../utils/app-error.js';
import { recordAudit } from '../../utils/audit.js';
import { paginatedResponse, paginationArgs } from '../../utils/pagination.js';
import { generateDocumentNumber, moveStock, userSummary } from '../inventory/inventory.helpers.js';
import {
  getOpenShiftForRegister,
  getRegisterForStore,
  resolveSaleWarehouse,
  type Transaction,
} from '../pos/pos.helpers.js';
import {
  priceSale,
  type AppliedDiscount,
  type PricedProduct,
  type ResolvedItemDiscount,
  type ResolvedOrderDiscount,
} from './sale.calculator.js';
import type { CreateSaleInput, SaleListQuery, VoidSaleInput } from './sale.schemas.js';
import type { DiscountRule } from '../discounts/discount.calculator.js';

const saleDetail = {
  store: { select: { id: true, name: true, code: true, address: true, phone: true, email: true } },
  register: { select: { id: true, storeId: true, name: true, code: true } },
  shift: { select: { id: true, shiftNumber: true, status: true, openedAt: true, closedAt: true } },
  cashier: { select: userSummary },
  voidedByUser: { select: userSummary },
  customer: { select: { id: true, name: true, code: true, phone: true } },
  warehouse: { select: { id: true, storeId: true, name: true, code: true } },
  items: true,
  payments: { orderBy: { createdAt: 'asc' } },
  refunds: { select: { id: true, refundNumber: true, status: true, refundAmount: true } },
} satisfies Prisma.SaleInclude;

async function findSale(actor: AuthUser, id: string) {
  const sale = await prisma.sale.findUnique({ where: { id }, include: saleDetail });

  if (!sale) {
    throw new AppError(404, 'Sale not found', 'NOT_FOUND');
  }

  assertStoreAccess(actor, sale.storeId);
  return sale;
}

async function resolveDiscount(
  tx: Transaction,
  code: string,
): Promise<{ rule: DiscountRule; applied: AppliedDiscount }> {
  const discount = await tx.discount.findUnique({ where: { code } });

  if (!discount) {
    throw new AppError(400, 'Discount code does not exist', 'INVALID_DISCOUNT_CODE');
  }

  return {
    applied: { id: discount.id, code: discount.code, name: discount.name },
    rule: {
      code: discount.code,
      name: discount.name,
      type: discount.type,
      value: discount.value,
      startDate: discount.startDate,
      endDate: discount.endDate,
      minPurchaseAmount: discount.minPurchaseAmount,
      maxDiscountAmount: discount.maxDiscountAmount,
      isActive: discount.isActive,
    },
  };
}

function assertManualDiscountPermission(actor: AuthUser): void {
  if (!hasPermission(actor, 'discounts.apply') && !hasPermission(actor, 'discounts.approve')) {
    throw new AppError(
      403,
      'You do not have permission to apply manual discounts',
      'DISCOUNT_PERMISSION_DENIED',
    );
  }
}

function validatePayments(payments: CreateSaleInput['payments'], totalAmount: Prisma.Decimal) {
  let totalPaid = new Prisma.Decimal(0);
  let cashPaid = new Prisma.Decimal(0);

  for (const payment of payments) {
    if (payment.method === 'BANK_TRANSFER' || payment.method === 'QR_PAYMENT') {
      if (payment.confirmed !== true || !payment.referenceNumber) {
        throw new AppError(
          400,
          'Bank transfer and QR payments require a confirmed reference number',
          'PAYMENT_NOT_CONFIRMED',
        );
      }
    }

    totalPaid = totalPaid.plus(payment.amount);

    if (payment.method === 'CASH') {
      cashPaid = cashPaid.plus(payment.amount);
    }
  }

  if (totalPaid.lt(totalAmount)) {
    throw new AppError(400, 'Payment total is less than the sale total', 'INSUFFICIENT_PAYMENT');
  }

  const change = totalPaid.minus(totalAmount);

  if (change.gt(0) && cashPaid.lt(change)) {
    throw new AppError(
      400,
      'Cash received is not enough to provide the required change',
      'INVALID_CHANGE',
    );
  }

  return { totalPaid, change };
}

export async function listSales(actor: AuthUser, query: SaleListQuery) {
  if (query.storeId) {
    assertStoreAccess(actor, query.storeId);
  }

  const where: Prisma.SaleWhereInput = {
    ...(hasAllStoreAccess(actor) ? {} : { storeId: { in: actor.storeIds } }),
    ...(query.storeId ? { storeId: query.storeId } : {}),
    ...(query.registerId ? { registerId: query.registerId } : {}),
    ...(query.shiftId ? { shiftId: query.shiftId } : {}),
    ...(query.cashierId ? { cashierId: query.cashierId } : {}),
    ...(query.customerId ? { customerId: query.customerId } : {}),
    ...(query.status ? { status: query.status } : {}),
    ...(query.soldFrom || query.soldTo
      ? {
          soldAt: {
            ...(query.soldFrom ? { gte: query.soldFrom } : {}),
            ...(query.soldTo ? { lte: query.soldTo } : {}),
          },
        }
      : {}),
    ...(query.search
      ? {
          OR: [
            { saleNumber: { contains: query.search, mode: 'insensitive' } },
            { note: { contains: query.search, mode: 'insensitive' } },
            { customer: { is: { name: { contains: query.search, mode: 'insensitive' } } } },
          ],
        }
      : {}),
  };

  const [data, total] = await Promise.all([
    prisma.sale.findMany({
      where,
      include: saleDetail,
      orderBy: { [query.sortBy]: query.sortOrder } as Prisma.SaleOrderByWithRelationInput,
      ...paginationArgs(query),
    }),
    prisma.sale.count({ where }),
  ]);

  return paginatedResponse(data, total, query);
}

export async function getSale(actor: AuthUser, id: string) {
  return findSale(actor, id);
}

export async function createSale(actor: AuthUser, input: CreateSaleInput, ipAddress?: string) {
  if (input.idempotencyKey) {
    const existing = await prisma.sale.findUnique({
      where: { idempotencyKey: input.idempotencyKey },
      include: saleDetail,
    });

    if (existing) {
      assertStoreAccess(actor, existing.storeId);
      return { sale: existing, created: false };
    }
  }

  try {
    const sale = await prisma.$transaction(async (tx) => {
      const store = await tx.store.findUnique({
        where: { id: input.storeId },
        select: { id: true, name: true, code: true, isActive: true },
      });

      if (!store) {
        throw new AppError(404, 'Store not found', 'NOT_FOUND');
      }

      assertStoreAccess(actor, store.id);

      if (!store.isActive) {
        throw new AppError(400, 'Store is inactive', 'STORE_INACTIVE');
      }

      const register = await getRegisterForStore(tx, store.id, input.registerId, true);
      const shift = await getOpenShiftForRegister(tx, register.id, actor);
      const warehouse = await resolveSaleWarehouse(tx, store.id, input.warehouseId);

      let customer = null;

      if (input.customerId) {
        customer = await tx.customer.findUnique({
          where: { id: input.customerId },
          select: { id: true, isActive: true },
        });

        if (!customer) {
          throw new AppError(400, 'Customer does not exist', 'INVALID_CUSTOMER');
        }

        if (!customer.isActive) {
          throw new AppError(400, 'Customer is inactive', 'CUSTOMER_INACTIVE');
        }
      }

      if (input.heldSaleId) {
        const held = await tx.heldSale.findUnique({ where: { id: input.heldSaleId } });

        if (!held) {
          throw new AppError(400, 'Held sale does not exist', 'INVALID_HELD_SALE');
        }

        if (held.storeId !== store.id || held.registerId !== register.id) {
          throw new AppError(
            400,
            'Held sale does not match the sale store or register',
            'HELD_SALE_MISMATCH',
          );
        }

        if (held.status !== 'ON_HOLD') {
          throw new AppError(409, 'Held sale is no longer on hold', 'HELD_SALE_NOT_OPEN');
        }

        if (held.cashierId !== actor.id && !hasPermission(actor, 'sales.view_all')) {
          throw new AppError(403, 'You cannot use another cashier held sale', 'FORBIDDEN');
        }
      }

      const productIds = input.items.map((item) => item.productId);

      if (new Set(productIds).size !== productIds.length) {
        throw new AppError(400, 'Duplicate products are not allowed', 'DUPLICATE_PRODUCT');
      }

      const products = await tx.product.findMany({
        where: { id: { in: productIds } },
        select: {
          id: true,
          name: true,
          sku: true,
          barcode: true,
          costPrice: true,
          sellingPrice: true,
          isTrackInventory: true,
          isActive: true,
          tax: { select: { rate: true, type: true, isInclusive: true } },
        },
      });

      if (products.length !== productIds.length) {
        throw new AppError(400, 'One or more products do not exist', 'INVALID_PRODUCT');
      }

      const productMap = new Map(products.map((product) => [product.id, product as PricedProduct]));

      const manualDiscountRequested =
        Boolean(input.discountAmount) || input.items.some((item) => Boolean(item.discountAmount));

      if (manualDiscountRequested) {
        assertManualDiscountPermission(actor);
      }

      const itemDiscounts = new Map<string, ResolvedItemDiscount>();

      for (const item of input.items) {
        if (item.discountCode) {
          itemDiscounts.set(item.productId, await resolveDiscount(tx, item.discountCode));
        }
      }

      let orderDiscount: ResolvedOrderDiscount | null = null;

      if (input.discountCode) {
        orderDiscount = await resolveDiscount(tx, input.discountCode);
      }

      const manualItemDiscounts = new Map(
        input.items
          .filter((item) => item.discountAmount)
          .map((item) => [item.productId, item.discountAmount!]),
      );

      const priced = priceSale({
        items: input.items,
        products: productMap,
        itemDiscounts,
        orderDiscount,
        manualOrderDiscount: input.discountAmount ?? null,
        manualItemDiscounts,
      });

      const trackedItems = priced.items.filter((item) => item.trackInventory);

      if (trackedItems.length > 0) {
        const stocks = await tx.stock.findMany({
          where: {
            warehouseId: warehouse.id,
            productId: { in: trackedItems.map((item) => item.productId) },
          },
          select: { productId: true, quantity: true, reservedQuantity: true },
        });
        const stockByProduct = new Map(stocks.map((stock) => [stock.productId, stock]));

        for (const item of trackedItems) {
          const stock = stockByProduct.get(item.productId);
          const available = stock
            ? stock.quantity.minus(stock.reservedQuantity)
            : new Prisma.Decimal(0);

          if (item.quantity.gt(available)) {
            throw new AppError(
              409,
              `Insufficient stock for product ${item.sku}`,
              'INSUFFICIENT_STOCK',
            );
          }
        }
      }

      const { totalPaid, change } = validatePayments(input.payments, priced.totalAmount);
      const now = new Date();

      const created = await tx.sale.create({
        data: {
          saleNumber: generateDocumentNumber('SALE'),
          idempotencyKey: input.idempotencyKey,
          storeId: store.id,
          registerId: register.id,
          shiftId: shift.id,
          cashierId: shift.cashierId,
          customerId: customer?.id,
          warehouseId: warehouse.id,
          subtotal: priced.subtotal,
          discountAmount: priced.discountAmount,
          taxAmount: priced.taxAmount,
          totalAmount: priced.totalAmount,
          paidAmount: totalPaid,
          changeAmount: change,
          status: 'DRAFT',
          discountId: priced.orderDiscount?.id ?? null,
          discountCode: priced.orderDiscount?.code ?? null,
          discountName: priced.orderDiscount?.name ?? null,
          note: input.note,
          items: { create: priced.items },
        },
        include: { items: true },
      });

      for (const item of priced.items) {
        if (!item.trackInventory) {
          continue;
        }

        await moveStock(tx, {
          warehouseId: warehouse.id,
          productId: item.productId,
          delta: item.quantity.negated(),
          type: 'SALE',
          referenceType: 'SALE',
          referenceId: created.id,
          note: input.note,
          createdBy: actor.id,
        });
      }

      for (const payment of input.payments) {
        await tx.payment.create({
          data: {
            paymentNumber: generateDocumentNumber('PAY'),
            saleId: created.id,
            method: payment.method,
            amount: payment.amount,
            referenceNumber: payment.referenceNumber,
            status: 'COMPLETED',
            paidAt: now,
          },
        });
      }

      if (input.heldSaleId) {
        const resumed = await tx.heldSale.updateMany({
          where: { id: input.heldSaleId, status: 'ON_HOLD' },
          data: { status: 'RESUMED' },
        });

        if (resumed.count === 0) {
          throw new AppError(409, 'Held sale is no longer on hold', 'HELD_SALE_NOT_OPEN');
        }
      }

      return tx.sale.update({
        where: { id: created.id },
        data: { status: 'COMPLETED', soldAt: now },
        include: saleDetail,
      });
    });

    await recordAudit({
      actorId: actor.id,
      storeId: sale.storeId,
      action: 'complete',
      module: 'sales',
      entityType: 'Sale',
      entityId: sale.id,
      details: {
        saleNumber: sale.saleNumber,
        totalAmount: sale.totalAmount.toString(),
        payments: sale.payments.length,
      },
      ipAddress,
    });

    return { sale, created: true };
  } catch (error) {
    if (
      input.idempotencyKey &&
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === 'P2002'
    ) {
      const existing = await prisma.sale.findUnique({
        where: { idempotencyKey: input.idempotencyKey },
        include: saleDetail,
      });

      if (existing) {
        assertStoreAccess(actor, existing.storeId);
        return { sale: existing, created: false };
      }
    }

    throw error;
  }
}

export async function voidSale(
  actor: AuthUser,
  id: string,
  input: VoidSaleInput,
  ipAddress?: string,
) {
  const existing = await findSale(actor, id);

  if (existing.status !== 'COMPLETED') {
    throw new AppError(409, 'Only completed sales can be voided', 'INVALID_STATUS_TRANSITION');
  }

  const sale = await prisma.$transaction(async (tx) => {
    const shift = await getOpenShiftForRegister(tx, existing.registerId, actor);

    const voided = await tx.sale.updateMany({
      where: { id, status: 'COMPLETED' },
      data: {
        status: 'VOIDED',
        voidedAt: new Date(),
        voidedBy: actor.id,
        voidReason: input.reason,
        voidShiftId: shift.id,
      },
    });

    if (voided.count === 0) {
      throw new AppError(
        409,
        'Sale has already been voided or refunded',
        'INVALID_STATUS_TRANSITION',
      );
    }

    for (const item of existing.items) {
      if (!item.trackInventory) {
        continue;
      }

      await moveStock(tx, {
        warehouseId: existing.warehouseId,
        productId: item.productId,
        delta: item.quantity,
        type: 'SALE_RETURN',
        referenceType: 'SALE_VOID',
        referenceId: existing.id,
        note: input.reason,
        createdBy: actor.id,
      });
    }

    const payments = await tx.payment.findMany({
      where: { saleId: existing.id, status: { in: ['COMPLETED', 'PARTIALLY_REFUNDED'] } },
    });

    for (const payment of payments) {
      await tx.payment.update({
        where: { id: payment.id },
        data: { status: 'REFUNDED', refundedAmount: payment.amount },
      });
    }

    return tx.sale.findUniqueOrThrow({ where: { id }, include: saleDetail });
  });

  await recordAudit({
    actorId: actor.id,
    storeId: existing.storeId,
    action: 'void',
    module: 'sales',
    entityType: 'Sale',
    entityId: id,
    details: { saleNumber: existing.saleNumber, reason: input.reason },
    ipAddress,
  });

  return sale;
}
