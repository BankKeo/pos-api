import { z } from 'zod';

import { booleanQuerySchema, paginationFields, uuidSchema } from '../../utils/validation.js';

const thresholdField = z.coerce.number().int().min(0).max(1_000_000).optional();

export const stockListQuerySchema = z
  .object({
    ...paginationFields,
    warehouseId: uuidSchema.optional(),
    productId: uuidSchema.optional(),
    storeId: uuidSchema.optional(),
    lowStock: booleanQuerySchema,
    threshold: thresholdField,
    sortBy: z.enum(['createdAt', 'updatedAt', 'quantity']).default('createdAt'),
  })
  .strict();

export const stockWarehouseParamSchema = z.object({ warehouseId: uuidSchema }).strict();
export const stockProductParamSchema = z.object({ productId: uuidSchema }).strict();

export type StockListQuery = z.infer<typeof stockListQuerySchema>;
export type StockWarehouseParam = z.infer<typeof stockWarehouseParamSchema>;
