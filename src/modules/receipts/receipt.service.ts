import { prisma } from '../../config/prisma.js';
import type { AuthUser } from '../../types/auth.js';
import { assertStoreAccess, hasPermission } from '../../utils/access.js';
import { AppError } from '../../utils/app-error.js';
import { getReceiptFooter } from '../pos/pos.helpers.js';
import type { ReceiptQuery } from './receipt.schemas.js';

export async function getReceipt(actor: AuthUser, saleId: string, query: ReceiptQuery) {
  const sale = await prisma.sale.findUnique({
    where: { id: saleId },
    include: {
      store: {
        select: {
          id: true,
          name: true,
          code: true,
          address: true,
          city: true,
          country: true,
          phone: true,
          email: true,
        },
      },
      register: { select: { id: true, name: true, code: true } },
      shift: { select: { id: true, shiftNumber: true } },
      cashier: { select: { id: true, name: true, username: true } },
      voidedByUser: { select: { id: true, name: true, username: true } },
      customer: { select: { id: true, name: true, code: true, phone: true, email: true } },
      items: { orderBy: { productName: 'asc' } },
      payments: { orderBy: { createdAt: 'asc' } },
    },
  });

  if (!sale) {
    throw new AppError(404, 'Sale not found', 'NOT_FOUND');
  }

  assertStoreAccess(actor, sale.storeId);

  if (query.reprint && !hasPermission(actor, 'receipts.reprint')) {
    throw new AppError(403, 'You cannot reprint receipts', 'FORBIDDEN');
  }

  const footer = await getReceiptFooter(sale.storeId);

  return {
    receiptNumber: sale.saleNumber,
    saleNumber: sale.saleNumber,
    status: sale.status,
    dateTime: sale.soldAt ?? sale.createdAt,
    store: sale.store,
    cashier: sale.cashier,
    register: sale.register,
    shift: sale.shift,
    customer: sale.customer,
    items: sale.items.map((item) => ({
      productName: item.productName,
      sku: item.sku,
      barcode: item.barcode,
      quantity: item.quantity,
      unitPrice: item.unitPrice,
      discountAmount: item.discountAmount,
      taxRate: item.taxRate,
      taxAmount: item.taxAmount,
      lineSubtotal: item.lineSubtotal,
      lineTotal: item.lineTotal,
    })),
    subtotal: sale.subtotal,
    discountAmount: sale.discountAmount,
    taxAmount: sale.taxAmount,
    totalAmount: sale.totalAmount,
    paidAmount: sale.paidAmount,
    changeAmount: sale.changeAmount,
    discountCode: sale.discountCode,
    discountName: sale.discountName,
    payments: sale.payments.map((payment) => ({
      paymentNumber: payment.paymentNumber,
      method: payment.method,
      amount: payment.amount,
      referenceNumber: payment.referenceNumber,
      status: payment.status,
    })),
    footer,
    reprint: query.reprint === true,
    voidedAt: sale.voidedAt,
    voidReason: sale.voidReason,
    voidedBy: sale.voidedByUser,
  };
}
