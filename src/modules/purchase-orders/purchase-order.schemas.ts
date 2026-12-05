import { z } from 'zod';

import {
  hasAtLeastOneKey,
  moneySchema,
  optionalText,
  paginationFields,
  positiveQuantitySchema,
  uuidSchema,
} from '../../utils/validation.js';

const purchaseOrderItemSchema = z
  .object({
    productId: uuidSchema,
    quantity: positiveQuantitySchema,
    unitCost: moneySchema,
    discountAmount: moneySchema.optional(),
    taxAmount: moneySchema.optional(),
  })
  .strict();

const itemsSchema = z.array(purchaseOrderItemSchema).min(1).max(500);

export const createPurchaseOrderSchema = z
  .object({
    storeId: uuidSchema,
    supplierId: uuidSchema,
    warehouseId: uuidSchema,
    orderDate: z.coerce.date().optional(),
    expectedDate: z.coerce.date().nullable().optional(),
    note: optionalText(2000),
    items: itemsSchema,
  })
  .strict();

export const updatePurchaseOrderSchema = z
  .object({
    supplierId: uuidSchema.optional(),
    warehouseId: uuidSchema.optional(),
    orderDate: z.coerce.date().optional(),
    expectedDate: z.coerce.date().nullable().optional(),
    note: optionalText(2000),
    items: itemsSchema.optional(),
  })
  .strict()
  .refine(hasAtLeastOneKey, 'At least one field must be provided');

export const purchaseOrderListQuerySchema = z
  .object({
    ...paginationFields,
    storeId: uuidSchema.optional(),
    supplierId: uuidSchema.optional(),
    warehouseId: uuidSchema.optional(),
    status: z.enum(['DRAFT', 'APPROVED', 'PARTIALLY_RECEIVED', 'RECEIVED', 'CANCELLED']).optional(),
    sortBy: z.enum(['createdAt', 'updatedAt', 'orderDate', 'totalAmount']).default('createdAt'),
  })
  .strict();

export type PurchaseOrderItemInput = z.infer<typeof purchaseOrderItemSchema>;
export type CreatePurchaseOrderInput = z.infer<typeof createPurchaseOrderSchema>;
export type UpdatePurchaseOrderInput = z.infer<typeof updatePurchaseOrderSchema>;
export type PurchaseOrderListQuery = z.infer<typeof purchaseOrderListQuerySchema>;
