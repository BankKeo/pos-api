import { z } from 'zod';

import {
  booleanQuerySchema,
  codeSchema,
  nullableEmailSchema,
  optionalText,
  paginationFields,
  hasAtLeastOneKey,
} from '../../utils/validation.js';

const storeFields = {
  name: z.string().trim().min(1, 'Store name is required').max(150),
  code: codeSchema,
  description: optionalText(2000),
  phone: optionalText(30),
  email: nullableEmailSchema,
  address: optionalText(500),
  city: optionalText(100),
  country: optionalText(100),
  logo: optionalText(500),
  isActive: z.boolean().optional(),
};

export const createStoreSchema = z.object(storeFields).strict();

export const updateStoreSchema = z
  .object(storeFields)
  .partial()
  .strict()
  .refine(hasAtLeastOneKey, 'At least one field must be provided');

export const storeListQuerySchema = z
  .object({
    ...paginationFields,
    isActive: booleanQuerySchema,
    sortBy: z.enum(['createdAt', 'updatedAt', 'name', 'code']).default('createdAt'),
  })
  .strict();

export type CreateStoreInput = z.infer<typeof createStoreSchema>;
export type UpdateStoreInput = z.infer<typeof updateStoreSchema>;
export type StoreListQuery = z.infer<typeof storeListQuerySchema>;
