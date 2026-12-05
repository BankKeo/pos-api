import { z } from 'zod';

import {
  hasAtLeastOneKey,
  moneySchema,
  optionalText,
  paginationFields,
  quantitySchema,
  uuidSchema,
} from '../../utils/validation.js';

const adjustmentItemSchema = z
  .object({
    productId: uuidSchema,
    countedQuantity: quantitySchema,
    unitCost: moneySchema.optional(),
  })
  .strict();

const itemsSchema = z.array(adjustmentItemSchema).min(1).max(500);

export const createStockAdjustmentSchema = z
  .object({
    warehouseId: uuidSchema,
    reason: z.string().trim().min(1, 'Reason is required').max(500),
    note: optionalText(2000),
    items: itemsSchema,
  })
  .strict();

export const updateStockAdjustmentSchema = z
  .object({
    reason: z.string().trim().min(1).max(500).optional(),
    note: optionalText(2000),
    items: itemsSchema.optional(),
  })
  .strict()
  .refine(hasAtLeastOneKey, 'At least one field must be provided');

export const stockAdjustmentListQuerySchema = z
  .object({
    ...paginationFields,
    warehouseId: uuidSchema.optional(),
    status: z.enum(['DRAFT', 'APPROVED', 'CANCELLED']).optional(),
    createdFrom: z.coerce.date().optional(),
    createdTo: z.coerce.date().optional(),
    sortBy: z.enum(['createdAt', 'updatedAt', 'adjustmentNumber']).default('createdAt'),
  })
  .strict();

export type AdjustmentItemInput = z.infer<typeof adjustmentItemSchema>;
export type CreateStockAdjustmentInput = z.infer<typeof createStockAdjustmentSchema>;
export type UpdateStockAdjustmentInput = z.infer<typeof updateStockAdjustmentSchema>;
export type StockAdjustmentListQuery = z.infer<typeof stockAdjustmentListQuerySchema>;
