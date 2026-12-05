import { z } from 'zod';

import {
  booleanQuerySchema,
  codeSchema,
  hasAtLeastOneKey,
  optionalText,
  paginationFields,
  uuidSchema,
} from '../../utils/validation.js';

const registerFields = {
  name: z.string().trim().min(1, 'Register name is required').max(150),
  code: codeSchema,
  description: optionalText(2000),
  isActive: z.boolean().optional(),
};

export const createRegisterSchema = z.object({ storeId: uuidSchema, ...registerFields }).strict();

export const updateRegisterSchema = z
  .object(registerFields)
  .partial()
  .strict()
  .refine(hasAtLeastOneKey, 'At least one field must be provided');

export const registerListQuerySchema = z
  .object({
    ...paginationFields,
    storeId: uuidSchema.optional(),
    isActive: booleanQuerySchema,
    sortBy: z.enum(['createdAt', 'updatedAt', 'name', 'code']).default('createdAt'),
  })
  .strict();

export type CreateRegisterInput = z.infer<typeof createRegisterSchema>;
export type UpdateRegisterInput = z.infer<typeof updateRegisterSchema>;
export type RegisterListQuery = z.infer<typeof registerListQuerySchema>;
