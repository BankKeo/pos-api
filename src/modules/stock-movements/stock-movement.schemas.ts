import { z } from 'zod';

import { paginationFields, uuidSchema } from '../../utils/validation.js';

export const stockMovementTypeSchema = z.enum([
  'PURCHASE',
  'SALE',
  'SALE_RETURN',
  'PURCHASE_RETURN',
  'TRANSFER_IN',
  'TRANSFER_OUT',
  'ADJUSTMENT_IN',
  'ADJUSTMENT_OUT',
  'OPENING_STOCK',
  'STOCK_COUNT',
]);

export const stockMovementListQuerySchema = z
  .object({
    ...paginationFields,
    warehouseId: uuidSchema.optional(),
    productId: uuidSchema.optional(),
    type: stockMovementTypeSchema.optional(),
    referenceType: z.string().trim().max(50).optional(),
    referenceId: z.string().trim().max(100).optional(),
    createdFrom: z.coerce.date().optional(),
    createdTo: z.coerce.date().optional(),
  })
  .strict();

export type StockMovementListQuery = z.infer<typeof stockMovementListQuerySchema>;
