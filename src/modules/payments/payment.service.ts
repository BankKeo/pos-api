import { prisma } from '../../config/prisma.js';
import type { Prisma } from '../../generated/prisma/client.js';
import type { AuthUser } from '../../types/auth.js';
import { assertStoreAccess, hasAllStoreAccess } from '../../utils/access.js';
import { AppError } from '../../utils/app-error.js';
import { paginatedResponse, paginationArgs } from '../../utils/pagination.js';
import type { PaymentListQuery } from './payment.schemas.js';

const paymentDetail = {
  sale: {
    select: {
      id: true,
      saleNumber: true,
      storeId: true,
      status: true,
      soldAt: true,
      cashier: { select: { id: true, name: true, username: true } },
    },
  },
} satisfies Prisma.PaymentInclude;

export async function listPayments(actor: AuthUser, query: PaymentListQuery) {
  const where: Prisma.PaymentWhereInput = {
    ...(query.saleId ? { saleId: query.saleId } : {}),
    ...(query.method ? { method: query.method } : {}),
    ...(query.status ? { status: query.status } : {}),
    ...(query.paidFrom || query.paidTo
      ? {
          paidAt: {
            ...(query.paidFrom ? { gte: query.paidFrom } : {}),
            ...(query.paidTo ? { lte: query.paidTo } : {}),
          },
        }
      : {}),
    ...(hasAllStoreAccess(actor) ? {} : { sale: { is: { storeId: { in: actor.storeIds } } } }),
  };

  const [data, total] = await Promise.all([
    prisma.payment.findMany({
      where,
      include: paymentDetail,
      orderBy: { [query.sortBy]: query.sortOrder } as Prisma.PaymentOrderByWithRelationInput,
      ...paginationArgs(query),
    }),
    prisma.payment.count({ where }),
  ]);

  return paginatedResponse(data, total, query);
}

export async function getPayment(actor: AuthUser, id: string) {
  const payment = await prisma.payment.findUnique({ where: { id }, include: paymentDetail });

  if (!payment) {
    throw new AppError(404, 'Payment not found', 'NOT_FOUND');
  }

  assertStoreAccess(actor, payment.sale.storeId);
  return payment;
}
