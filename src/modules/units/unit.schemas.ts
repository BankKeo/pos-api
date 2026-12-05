import { z } from 'zod';

import {
  booleanQuerySchema,
  codeSchema,
  hasAtLeastOneKey,
  optionalText,
  paginationFields,
} from '../../utils/validation.js';

const unitFields = {
  name: z.string().trim().min(1, 'Unit name is required').max(100),
  abbreviation: z.string().trim().min(1, 'Abbreviation is required').max(20),
  code: codeSchema,
  description: optionalText(2000),
  isActive: z.boolean().optional(),
};

export const createUnitSchema = z.object(unitFields).strict();

export const updateUnitSchema = z
  .object(unitFields)
  .partial()
  .strict()
  .refine(hasAtLeastOneKey, 'At least one field must be provided');

export const unitListQuerySchema = z
  .object({
    ...paginationFields,
    isActive: booleanQuerySchema,
    sortBy: z.enum(['createdAt', 'updatedAt', 'name', 'code']).default('createdAt'),
  })
  .strict();

export type CreateUnitInput = z.infer<typeof createUnitSchema>;
export type UpdateUnitInput = z.infer<typeof updateUnitSchema>;
export type UnitListQuery = z.infer<typeof unitListQuerySchema>;
