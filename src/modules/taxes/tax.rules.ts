import type { Prisma, TaxType } from '../../generated/prisma/client.js';
import { AppError } from '../../utils/app-error.js';

export function assertValidTaxRate(type: TaxType, rate: Prisma.Decimal): void {
  if (rate.lt(0)) {
    throw new AppError(400, 'Tax rate cannot be negative', 'INVALID_TAX_RATE');
  }

  if (type === 'PERCENTAGE' && rate.gt(100)) {
    throw new AppError(400, 'Percentage tax rates cannot exceed 100', 'INVALID_TAX_RATE');
  }
}
