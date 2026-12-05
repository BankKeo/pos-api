import { z } from 'zod';

import {
  booleanQuerySchema,
  hasAtLeastOneKey,
  moneySchema,
  paginationFields,
  taxRateSchema,
} from '../../utils/validation.js';

const discountCodeSchema = z
  .string()
  .trim()
  .min(1, 'Discount code is required')
  .max(50)
  .regex(
    /^[A-Za-z0-9._-]+$/,
    'Discount code may only contain letters, numbers, dots, dashes and underscores',
  )
  .transform((value) => value.toUpperCase());

const discountFields = {
  name: z.string().trim().min(1, 'Discount name is required').max(150),
  code: discountCodeSchema,
  type: z.enum(['PERCENTAGE', 'FIXED']),
  value: taxRateSchema,
  startDate: z.coerce.date().nullable().optional(),
  endDate: z.coerce.date().nullable().optional(),
  minPurchaseAmount: moneySchema.optional(),
  maxDiscountAmount: moneySchema.nullable().optional(),
  isActive: z.boolean().optional(),
};

export const createDiscountSchema = z.object(discountFields).strict();

export const updateDiscountSchema = z
  .object(discountFields)
  .partial()
  .strict()
  .refine(hasAtLeastOneKey, 'At least one field must be provided');

export const discountListQuerySchema = z
  .object({
    ...paginationFields,
    type: z.enum(['PERCENTAGE', 'FIXED']).optional(),
    isActive: booleanQuerySchema,
    sortBy: z.enum(['createdAt', 'updatedAt', 'name', 'code', 'value']).default('createdAt'),
  })
  .strict();

export type CreateDiscountInput = z.infer<typeof createDiscountSchema>;
export type UpdateDiscountInput = z.infer<typeof updateDiscountSchema>;
export type DiscountListQuery = z.infer<typeof discountListQuerySchema>;
