import { z } from 'zod';

import {
  booleanQuerySchema,
  codeSchema,
  hasAtLeastOneKey,
  optionalText,
  paginationFields,
} from '../../utils/validation.js';

const brandFields = {
  name: z.string().trim().min(1, 'Brand name is required').max(150),
  code: codeSchema,
  description: optionalText(2000),
  image: optionalText(500),
  isActive: z.boolean().optional(),
};

export const createBrandSchema = z.object(brandFields).strict();

export const updateBrandSchema = z
  .object(brandFields)
  .partial()
  .strict()
  .refine(hasAtLeastOneKey, 'At least one field must be provided');

export const brandListQuerySchema = z
  .object({
    ...paginationFields,
    isActive: booleanQuerySchema,
    sortBy: z.enum(['createdAt', 'updatedAt', 'name', 'code']).default('createdAt'),
  })
  .strict();

export type CreateBrandInput = z.infer<typeof createBrandSchema>;
export type UpdateBrandInput = z.infer<typeof updateBrandSchema>;
export type BrandListQuery = z.infer<typeof brandListQuerySchema>;
