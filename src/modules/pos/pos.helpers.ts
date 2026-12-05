import { prisma } from '../../config/prisma.js';
import { Prisma } from '../../generated/prisma/client.js';
import type { AuthUser } from '../../types/auth.js';
import { hasPermission } from '../../utils/access.js';
import { AppError } from '../../utils/app-error.js';

export type Transaction = Prisma.TransactionClient;

const decimal = (value: Prisma.Decimal | null | undefined): Prisma.Decimal =>
  new Prisma.Decimal(value ?? 0);

export async function getRegisterForStore(
  tx: Transaction,
  storeId: string,
  registerId: string,
  requireActive = true,
) {
  const register = await tx.register.findUnique({ where: { id: registerId } });

  if (!register) {
    throw new AppError(400, 'Register does not exist', 'INVALID_REGISTER');
  }

  if (register.storeId !== storeId) {
    throw new AppError(400, 'Register does not belong to the store', 'REGISTER_STORE_MISMATCH');
  }

  if (requireActive && !register.isActive) {
    throw new AppError(400, 'Register is inactive', 'REGISTER_INACTIVE');
  }

  return register;
}

export async function resolveSaleWarehouse(tx: Transaction, storeId: string, warehouseId?: string) {
  if (warehouseId) {
    const warehouse = await tx.warehouse.findUnique({ where: { id: warehouseId } });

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

  const warehouse =
    (await tx.warehouse.findFirst({
      where: { storeId, isActive: true, isDefault: true },
    })) ??
    (await tx.warehouse.findFirst({
      where: { storeId, isActive: true },
      orderBy: { createdAt: 'asc' },
    }));

  if (!warehouse) {
    throw new AppError(400, 'Store has no active warehouse', 'NO_ACTIVE_WAREHOUSE');
  }

  return warehouse;
}

export async function getOpenShiftForRegister(
  tx: Transaction,
  registerId: string,
  actor: AuthUser,
  requireCashier = true,
) {
  const shift = await tx.shift.findFirst({
    where: { registerId, status: 'OPEN' },
    include: { register: true, store: { select: { id: true, name: true, code: true } } },
  });

  if (!shift) {
    throw new AppError(409, 'The register has no open cashier shift', 'NO_OPEN_SHIFT');
  }

  if (requireCashier && shift.cashierId !== actor.id && !hasPermission(actor, 'shifts.manage')) {
    throw new AppError(403, 'You are not the cashier for this open shift', 'SHIFT_ACCESS_DENIED');
  }

  return shift;
}

export async function getCurrentOpenShift(tx: Transaction, actor: AuthUser) {
  return tx.shift.findFirst({
    where: { cashierId: actor.id, status: 'OPEN' },
    include: { register: true, store: { select: { id: true, name: true, code: true } } },
    orderBy: { openedAt: 'desc' },
  });
}

export function assertHeldSaleAccess(actor: AuthUser, held: { cashierId: string }): void {
  if (held.cashierId !== actor.id && !hasPermission(actor, 'sales.view_all')) {
    throw new AppError(403, 'You cannot access another cashier held sale', 'FORBIDDEN');
  }
}

export async function computeExpectedCash(shiftId: string): Promise<Prisma.Decimal> {
  const shift = await prisma.shift.findUnique({
    where: { id: shiftId },
    select: { openingCash: true },
  });

  if (!shift) {
    throw new AppError(404, 'Shift not found', 'NOT_FOUND');
  }

  const [cashPayments, change, cashIn, cashOut, cashRefunds, voidedPayments, voidedChange] =
    await Promise.all([
      prisma.payment.aggregate({
        where: {
          method: 'CASH',
          status: { notIn: ['PENDING', 'FAILED'] },
          sale: { shiftId, status: { not: 'VOIDED' } },
        },
        _sum: { amount: true },
      }),
      prisma.sale.aggregate({
        where: { shiftId, status: { not: 'VOIDED' }, changeAmount: { gt: 0 } },
        _sum: { changeAmount: true },
      }),
      prisma.cashTransaction.aggregate({
        where: { shiftId, type: 'CASH_IN' },
        _sum: { amount: true },
      }),
      prisma.cashTransaction.aggregate({
        where: { shiftId, type: 'CASH_OUT' },
        _sum: { amount: true },
      }),
      prisma.refund.aggregate({
        where: { shiftId, status: 'COMPLETED', paymentMethod: 'CASH' },
        _sum: { refundAmount: true },
      }),
      prisma.payment.aggregate({
        where: {
          method: 'CASH',
          status: { notIn: ['PENDING', 'FAILED'] },
          sale: { voidShiftId: shiftId, shiftId: { not: shiftId } },
        },
        _sum: { amount: true },
      }),
      prisma.sale.aggregate({
        where: { voidShiftId: shiftId, shiftId: { not: shiftId }, status: 'VOIDED' },
        _sum: { changeAmount: true },
      }),
    ]);

  return shift.openingCash
    .plus(decimal(cashPayments._sum.amount))
    .minus(decimal(change._sum.changeAmount))
    .plus(decimal(cashIn._sum.amount))
    .minus(decimal(cashOut._sum.amount))
    .minus(decimal(cashRefunds._sum.refundAmount))
    .minus(decimal(voidedPayments._sum.amount))
    .plus(decimal(voidedChange._sum.changeAmount));
}

export async function getReceiptFooter(storeId: string): Promise<string> {
  const [globalSetting, storeSetting] = await Promise.all([
    prisma.globalSetting.findUnique({
      where: { key: 'receipt.footer' },
      select: { value: true },
    }),
    prisma.storeSetting.findUnique({
      where: { storeId_key: { storeId, key: 'receipt.footer' } },
      select: { value: true },
    }),
  ]);

  const value = storeSetting?.value ?? globalSetting?.value ?? '';
  return typeof value === 'string' ? value : String(value);
}
