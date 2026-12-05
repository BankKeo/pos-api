import { z } from 'zod';

import {
  booleanQuerySchema,
  hasAtLeastOneKey,
  moneySchema,
  nullableText,
  optionalText,
  paginationFields,
  uuidSchema,
} from '../../utils/validation.js';

const productFields = {
  name: z.string().trim().min(1, 'Product name is required').max(200),
  sku: z
    .string()
    .trim()
    .min(1, 'SKU is required')
    .max(100)
    .regex(
      /^[A-Za-z0-9._-]+$/,
      'SKU may only contain letters, numbers, dots, dashes and underscores',
    ),
  barcode: nullableText(100),
  description: optionalText(4000),
  image: optionalText(500),
  categoryId: uuidSchema,
  brandId: uuidSchema.nullable().optional(),
  unitId: uuidSchema,
  taxId: uuidSchema.nullable().optional(),
  costPrice: moneySchema,
  sellingPrice: moneySchema,
  isTrackInventory: z.boolean().optional(),
  isActive: z.boolean().optional(),
};

export const createProductSchema = z.object(productFields).strict();

export const updateProductSchema = z
  .object(productFields)
  .partial()
  .strict()
  .refine(hasAtLeastOneKey, 'At least one field must be provided');

export const productListQuerySchema = z
  .object({
    ...paginationFields,
    categoryId: uuidSchema.optional(),
    brandId: uuidSchema.optional(),
    unitId: uuidSchema.optional(),
    taxId: uuidSchema.optional(),
    isActive: booleanQuerySchema,
    isTrackInventory: booleanQuerySchema,
    sortBy: z
      .enum(['createdAt', 'updatedAt', 'name', 'sku', 'costPrice', 'sellingPrice'])
      .default('createdAt'),
  })
  .strict();

export type CreateProductInput = z.infer<typeof createProductSchema>;
export type UpdateProductInput = z.infer<typeof updateProductSchema>;
export type ProductListQuery = z.infer<typeof productListQuerySchema>;
