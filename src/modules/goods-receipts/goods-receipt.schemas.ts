import { z } from 'zod';

import {
  moneySchema,
  optionalText,
  paginationFields,
  positiveQuantitySchema,
  uuidSchema,
} from '../../utils/validation.js';

const goodsReceiptItemSchema = z
  .object({
    productId: uuidSchema,
    receivedQuantity: positiveQuantitySchema,
    unitCost: moneySchema.optional(),
  })
  .strict();

export const createGoodsReceiptSchema = z
  .object({
    purchaseOrderId: uuidSchema,
    warehouseId: uuidSchema.optional(),
    receiptDate: z.coerce.date().optional(),
    note: optionalText(2000),
    items: z.array(goodsReceiptItemSchema).min(1).max(500),
  })
  .strict();

export const goodsReceiptListQuerySchema = z
  .object({
    ...paginationFields,
    purchaseOrderId: uuidSchema.optional(),
    warehouseId: uuidSchema.optional(),
    supplierId: uuidSchema.optional(),
    status: z.enum(['DRAFT', 'COMPLETED', 'CANCELLED']).optional(),
    receiptFrom: z.coerce.date().optional(),
    receiptTo: z.coerce.date().optional(),
    sortBy: z.enum(['createdAt', 'receiptDate']).default('createdAt'),
  })
  .strict();

export type GoodsReceiptItemInput = z.infer<typeof goodsReceiptItemSchema>;
export type CreateGoodsReceiptInput = z.infer<typeof createGoodsReceiptSchema>;
export type GoodsReceiptListQuery = z.infer<typeof goodsReceiptListQuerySchema>;
