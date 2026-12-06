import { prisma } from '../../config/prisma.js';
import type { Prisma } from '../../generated/prisma/client.js';
import type { AuthUser } from '../../types/auth.js';
import { hasPermission } from '../../utils/access.js';
import { AppError } from '../../utils/app-error.js';

export type Transaction = Prisma.TransactionClient;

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

export function assertHeldSaleAccess(actor: AuthUser, held: { cashierId: string }): void {
  if (held.cashierId !== actor.id && !hasPermission(actor, 'sales.view_all')) {
    throw new AppError(403, 'You cannot access another cashier held sale', 'FORBIDDEN');
  }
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
