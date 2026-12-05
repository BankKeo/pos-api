import { z } from 'zod';

import {
  booleanQuerySchema,
  codeSchema,
  hasAtLeastOneKey,
  optionalText,
  paginationFields,
  uuidSchema,
} from '../../utils/validation.js';

const warehouseFields = {
  name: z.string().trim().min(1, 'Warehouse name is required').max(150),
  code: codeSchema,
  description: optionalText(2000),
  address: optionalText(500),
  isDefault: z.boolean().optional(),
  isActive: z.boolean().optional(),
};

export const createWarehouseSchema = z.object({ storeId: uuidSchema, ...warehouseFields }).strict();

export const updateWarehouseSchema = z
  .object(warehouseFields)
  .partial()
  .strict()
  .refine(hasAtLeastOneKey, 'At least one field must be provided');

export const warehouseListQuerySchema = z
  .object({
    ...paginationFields,
    storeId: uuidSchema.optional(),
    isActive: booleanQuerySchema,
    isDefault: booleanQuerySchema,
    sortBy: z.enum(['createdAt', 'updatedAt', 'name', 'code']).default('createdAt'),
  })
  .strict();

export type CreateWarehouseInput = z.infer<typeof createWarehouseSchema>;
export type UpdateWarehouseInput = z.infer<typeof updateWarehouseSchema>;
export type WarehouseListQuery = z.infer<typeof warehouseListQuerySchema>;
