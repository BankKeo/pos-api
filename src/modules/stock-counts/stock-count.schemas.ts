import { z } from 'zod';

import {
  hasAtLeastOneKey,
  optionalText,
  paginationFields,
  quantitySchema,
  uuidSchema,
} from '../../utils/validation.js';

const countItemCreateSchema = z
  .object({
    productId: uuidSchema,
    countedQuantity: quantitySchema.nullable().optional(),
  })
  .strict();

const countItemUpdateSchema = z
  .object({
    productId: uuidSchema,
    countedQuantity: quantitySchema.nullable(),
  })
  .strict();

export const createStockCountSchema = z
  .object({
    warehouseId: uuidSchema,
    countDate: z.coerce.date().optional(),
    note: optionalText(2000),
    status: z.enum(['DRAFT', 'IN_PROGRESS']).optional(),
    items: z.array(countItemCreateSchema).max(1000).optional(),
  })
  .strict();

export const updateStockCountSchema = z
  .object({
    countDate: z.coerce.date().optional(),
    note: optionalText(2000),
    status: z.enum(['DRAFT', 'IN_PROGRESS']).optional(),
    items: z.array(countItemUpdateSchema).max(1000).optional(),
  })
  .strict()
  .refine(hasAtLeastOneKey, 'At least one field must be provided');

export const stockCountListQuerySchema = z
  .object({
    ...paginationFields,
    warehouseId: uuidSchema.optional(),
    status: z.enum(['DRAFT', 'IN_PROGRESS', 'COMPLETED', 'CANCELLED']).optional(),
    countFrom: z.coerce.date().optional(),
    countTo: z.coerce.date().optional(),
    sortBy: z.enum(['createdAt', 'updatedAt', 'countDate']).default('createdAt'),
  })
  .strict();

export type StockCountItemCreateInput = z.infer<typeof countItemCreateSchema>;
export type StockCountItemUpdateInput = z.infer<typeof countItemUpdateSchema>;
export type CreateStockCountInput = z.infer<typeof createStockCountSchema>;
export type UpdateStockCountInput = z.infer<typeof updateStockCountSchema>;
export type StockCountListQuery = z.infer<typeof stockCountListQuerySchema>;
