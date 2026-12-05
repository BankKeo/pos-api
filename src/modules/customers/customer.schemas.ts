import { z } from 'zod';

import {
  booleanQuerySchema,
  codeSchema,
  hasAtLeastOneKey,
  nullableEmailSchema,
  nullablePhoneSchema,
  optionalText,
  paginationFields,
} from '../../utils/validation.js';

const customerFields = {
  code: codeSchema,
  name: z.string().trim().min(1, 'Customer name is required').max(150),
  phone: nullablePhoneSchema,
  email: nullableEmailSchema,
  address: optionalText(500),
  city: optionalText(100),
  country: optionalText(100),
  taxNumber: optionalText(50),
  notes: optionalText(2000),
  isWalkIn: z.boolean().optional(),
  isActive: z.boolean().optional(),
};

export const createCustomerSchema = z.object(customerFields).strict();

export const updateCustomerSchema = z
  .object(customerFields)
  .partial()
  .strict()
  .refine(hasAtLeastOneKey, 'At least one field must be provided');

export const customerListQuerySchema = z
  .object({
    ...paginationFields,
    isActive: booleanQuerySchema,
    isWalkIn: booleanQuerySchema,
    city: z.string().trim().max(100).optional(),
    country: z.string().trim().max(100).optional(),
    sortBy: z.enum(['createdAt', 'updatedAt', 'name', 'code', 'city']).default('createdAt'),
  })
  .strict();

export type CreateCustomerInput = z.infer<typeof createCustomerSchema>;
export type UpdateCustomerInput = z.infer<typeof updateCustomerSchema>;
export type CustomerListQuery = z.infer<typeof customerListQuerySchema>;
