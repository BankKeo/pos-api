import { z } from 'zod';

import { paginationFields, positiveQuantitySchema, uuidSchema } from '../../utils/validation.js';

const refundItemSchema = z
  .object({
    saleItemId: uuidSchema,
    quantity: positiveQuantitySchema,
    restock: z.boolean().optional(),
  })
  .strict();

export const createRefundSchema = z
  .object({
    saleId: uuidSchema,
    reason: z.string().trim().min(1, 'Refund reason is required').max(500),
    paymentMethod: z.enum(['CASH', 'CARD', 'BANK_TRANSFER', 'QR_PAYMENT', 'OTHER']),
    items: z.array(refundItemSchema).min(1).max(500),
  })
  .strict();

export const refundListQuerySchema = z
  .object({
    ...paginationFields,
    saleId: uuidSchema.optional(),
    storeId: uuidSchema.optional(),
    shiftId: uuidSchema.optional(),
    status: z.enum(['DRAFT', 'COMPLETED', 'CANCELLED']).optional(),
    refundFrom: z.coerce.date().optional(),
    refundTo: z.coerce.date().optional(),
    sortBy: z.enum(['createdAt', 'refundAmount']).default('createdAt'),
  })
  .strict();

export type RefundItemInput = z.infer<typeof refundItemSchema>;
export type CreateRefundInput = z.infer<typeof createRefundSchema>;
export type RefundListQuery = z.infer<typeof refundListQuerySchema>;
