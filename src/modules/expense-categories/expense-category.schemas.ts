import { z } from 'zod';

import {
  booleanQuerySchema,
  codeSchema,
  hasAtLeastOneKey,
  optionalText,
  paginationFields,
} from '../../utils/validation.js';

const expenseCategoryFields = {
  name: z.string().trim().min(1, 'Category name is required').max(150),
  code: codeSchema,
  description: optionalText(2000),
  isActive: z.boolean().optional(),
};

export const createExpenseCategorySchema = z.object(expenseCategoryFields).strict();

export const updateExpenseCategorySchema = z
  .object(expenseCategoryFields)
  .partial()
  .strict()
  .refine(hasAtLeastOneKey, 'At least one field must be provided');

export const expenseCategoryListQuerySchema = z
  .object({
    ...paginationFields,
    isActive: booleanQuerySchema,
    sortBy: z.enum(['createdAt', 'updatedAt', 'name', 'code']).default('createdAt'),
  })
  .strict();

export type CreateExpenseCategoryInput = z.infer<typeof createExpenseCategorySchema>;
export type UpdateExpenseCategoryInput = z.infer<typeof updateExpenseCategorySchema>;
export type ExpenseCategoryListQuery = z.infer<typeof expenseCategoryListQuerySchema>;
