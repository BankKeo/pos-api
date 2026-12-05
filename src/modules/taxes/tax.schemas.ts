import { z } from 'zod';

import {
  booleanQuerySchema,
  codeSchema,
  hasAtLeastOneKey,
  optionalText,
  paginationFields,
  taxRateSchema,
} from '../../utils/validation.js';

const taxFields = {
  name: z.string().trim().min(1, 'Tax name is required').max(150),
  code: codeSchema,
  rate: taxRateSchema,
  type: z.enum(['PERCENTAGE', 'FIXED']),
  description: optionalText(2000),
  isInclusive: z.boolean().optional(),
  isActive: z.boolean().optional(),
};

export const createTaxSchema = z.object(taxFields).strict();

export const updateTaxSchema = z
  .object(taxFields)
  .partial()
  .strict()
  .refine(hasAtLeastOneKey, 'At least one field must be provided');

export const taxListQuerySchema = z
  .object({
    ...paginationFields,
    isActive: booleanQuerySchema,
    type: z.enum(['PERCENTAGE', 'FIXED']).optional(),
    isInclusive: booleanQuerySchema,
    sortBy: z.enum(['createdAt', 'updatedAt', 'name', 'code', 'rate']).default('createdAt'),
  })
  .strict();

export type CreateTaxInput = z.infer<typeof createTaxSchema>;
export type UpdateTaxInput = z.infer<typeof updateTaxSchema>;
export type TaxListQuery = z.infer<typeof taxListQuerySchema>;
