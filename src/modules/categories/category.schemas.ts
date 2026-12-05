import { z } from 'zod';

import {
  booleanQuerySchema,
  codeSchema,
  hasAtLeastOneKey,
  optionalText,
  paginationFields,
  uuidSchema,
} from '../../utils/validation.js';

const categoryFields = {
  name: z.string().trim().min(1, 'Category name is required').max(150),
  code: codeSchema,
  description: optionalText(2000),
  parentId: uuidSchema.nullable().optional(),
  image: optionalText(500),
  isActive: z.boolean().optional(),
};

export const createCategorySchema = z.object(categoryFields).strict();

export const updateCategorySchema = z
  .object(categoryFields)
  .partial()
  .strict()
  .refine(hasAtLeastOneKey, 'At least one field must be provided');

export const categoryListQuerySchema = z
  .object({
    ...paginationFields,
    isActive: booleanQuerySchema,
    parentId: uuidSchema.optional(),
    rootOnly: booleanQuerySchema,
    sortBy: z.enum(['createdAt', 'updatedAt', 'name', 'code']).default('createdAt'),
  })
  .strict();

export type CreateCategoryInput = z.infer<typeof createCategorySchema>;
export type UpdateCategoryInput = z.infer<typeof updateCategorySchema>;
export type CategoryListQuery = z.infer<typeof categoryListQuerySchema>;
