import { Prisma } from '../../generated/prisma/client.js';
import { AppError } from '../../utils/app-error.js';

export interface DiscountRule {
  code: string;
  name: string;
  type: 'PERCENTAGE' | 'FIXED';
  value: Prisma.Decimal;
  startDate: Date | null;
  endDate: Date | null;
  minPurchaseAmount: Prisma.Decimal;
  maxDiscountAmount: Prisma.Decimal | null;
  isActive: boolean;
}

export function assertDiscountUsable(discount: DiscountRule, base: Prisma.Decimal): void {
  if (!discount.isActive) {
    throw new AppError(400, 'Discount is inactive', 'DISCOUNT_INACTIVE');
  }

  const now = new Date();

  if (discount.startDate && discount.startDate > now) {
    throw new AppError(400, 'Discount is not active yet', 'DISCOUNT_NOT_STARTED');
  }

  if (discount.endDate && discount.endDate < now) {
    throw new AppError(400, 'Discount has expired', 'DISCOUNT_EXPIRED');
  }

  if (base.lt(discount.minPurchaseAmount)) {
    throw new AppError(
      400,
      'The minimum purchase amount for this discount has not been met',
      'DISCOUNT_MINIMUM_NOT_MET',
    );
  }
}

export function computeDiscountAmount(
  discount: DiscountRule,
  base: Prisma.Decimal,
): Prisma.Decimal {
  if (base.lte(0)) {
    return new Prisma.Decimal(0);
  }

  let amount = discount.type === 'PERCENTAGE' ? base.mul(discount.value).div(100) : discount.value;

  if (discount.maxDiscountAmount && amount.gt(discount.maxDiscountAmount)) {
    amount = discount.maxDiscountAmount;
  }

  if (amount.gt(base)) {
    amount = base;
  }

  return amount.toDecimalPlaces(2);
}
