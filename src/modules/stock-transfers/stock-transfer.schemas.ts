import { z } from 'zod';

import {
  optionalText,
  paginationFields,
  positiveQuantitySchema,
  uuidSchema,
} from '../../utils/validation.js';

const transferItemSchema = z
  .object({
    productId: uuidSchema,
    quantity: positiveQuantitySchema,
  })
  .strict();

export const createStockTransferSchema = z
  .object({
    fromWarehouseId: uuidSchema,
    toWarehouseId: uuidSchema,
    transferDate: z.coerce.date().optional(),
    note: optionalText(2000),
    items: z.array(transferItemSchema).min(1).max(500),
  })
  .strict();

export const stockTransferListQuerySchema = z
  .object({
    ...paginationFields,
    fromWarehouseId: uuidSchema.optional(),
    toWarehouseId: uuidSchema.optional(),
    status: z.enum(['DRAFT', 'APPROVED', 'IN_TRANSIT', 'COMPLETED', 'CANCELLED']).optional(),
    sortBy: z.enum(['createdAt', 'updatedAt', 'transferDate']).default('createdAt'),
  })
  .strict();

export type StockTransferItemInput = z.infer<typeof transferItemSchema>;
export type CreateStockTransferInput = z.infer<typeof createStockTransferSchema>;
export type StockTransferListQuery = z.infer<typeof stockTransferListQuerySchema>;
