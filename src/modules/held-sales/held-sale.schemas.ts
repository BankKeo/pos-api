import { z } from 'zod';

import {
  hasAtLeastOneKey,
  moneySchema,
  optionalText,
  paginationFields,
  positiveQuantitySchema,
  uuidSchema,
} from '../../utils/validation.js';

const discountCodeSchema = z
  .string()
  .trim()
  .min(1)
  .max(50)
  .transform((value) => value.toUpperCase());

const heldItemSchema = z
  .object({
    productId: uuidSchema,
    quantity: positiveQuantitySchema,
    discountCode: discountCodeSchema.optional(),
    discountAmount: moneySchema.optional(),
  })
  .strict()
  .refine(
    (item) => !(item.discountCode && item.discountAmount),
    'Provide either discountCode or discountAmount, not both',
  );

export const createHeldSaleSchema = z
  .object({
    storeId: uuidSchema,
    registerId: uuidSchema,
    customerId: uuidSchema.nullable().optional(),
    note: optionalText(2000),
    items: z.array(heldItemSchema).min(1).max(500),
  })
  .strict();

export const updateHeldSaleSchema = z
  .object({
    customerId: uuidSchema.nullable().optional(),
    note: optionalText(2000),
    items: z.array(heldItemSchema).min(1).max(500).optional(),
  })
  .strict()
  .refine(hasAtLeastOneKey, 'At least one field must be provided');

export const heldSaleListQuerySchema = z
  .object({
    ...paginationFields,
    storeId: uuidSchema.optional(),
    registerId: uuidSchema.optional(),
    shiftId: uuidSchema.optional(),
    cashierId: uuidSchema.optional(),
    customerId: uuidSchema.optional(),
    status: z.enum(['ON_HOLD', 'RESUMED', 'CANCELLED']).optional(),
    sortBy: z.enum(['createdAt', 'updatedAt']).default('createdAt'),
  })
  .strict();

export type HeldSaleItemInput = z.infer<typeof heldItemSchema>;
export type CreateHeldSaleInput = z.infer<typeof createHeldSaleSchema>;
export type UpdateHeldSaleInput = z.infer<typeof updateHeldSaleSchema>;
export type HeldSaleListQuery = z.infer<typeof heldSaleListQuerySchema>;
