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

const supplierFields = {
  code: codeSchema,
  name: z.string().trim().min(1, 'Supplier name is required').max(150),
  contactPerson: optionalText(150),
  phone: nullablePhoneSchema,
  email: nullableEmailSchema,
  address: optionalText(500),
  city: optionalText(100),
  country: optionalText(100),
  taxNumber: optionalText(50),
  notes: optionalText(2000),
  isActive: z.boolean().optional(),
};

export const createSupplierSchema = z.object(supplierFields).strict();

export const updateSupplierSchema = z
  .object(supplierFields)
  .partial()
  .strict()
  .refine(hasAtLeastOneKey, 'At least one field must be provided');

export const supplierListQuerySchema = z
  .object({
    ...paginationFields,
    isActive: booleanQuerySchema,
    city: z.string().trim().max(100).optional(),
    country: z.string().trim().max(100).optional(),
    sortBy: z.enum(['createdAt', 'updatedAt', 'name', 'code', 'city']).default('createdAt'),
  })
  .strict();

export type CreateSupplierInput = z.infer<typeof createSupplierSchema>;
export type UpdateSupplierInput = z.infer<typeof updateSupplierSchema>;
export type SupplierListQuery = z.infer<typeof supplierListQuerySchema>;
