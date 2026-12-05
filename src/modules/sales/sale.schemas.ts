import { z } from 'zod';

import {
  moneySchema,
  optionalText,
  paginationFields,
  positiveQuantitySchema,
  uuidSchema,
} from '../../utils/validation.js';

const discountCodeSchema = z
  .string()
  .trim()
  .min(1)
  .max(50)
  .transform((value) => value.toUpperCase());

const saleItemSchema = z
  .object({
    productId: uuidSchema,
    quantity: positiveQuantitySchema,
    discountCode: discountCodeSchema.optional(),
    discountAmount: moneySchema.optional(),
  })
  .strict()
  .refine(
    (item) => !(item.discountCode && item.discountAmount),
    'Provide either discountCode or discountAmount, not both',
  );

const paymentAmountSchema = moneySchema.refine(
  (value) => value.gt(0),
  'Payment amount must be greater than zero',
);

const paymentSchema = z
  .object({
    method: z.enum(['CASH', 'CARD', 'BANK_TRANSFER', 'QR_PAYMENT', 'OTHER']),
    amount: paymentAmountSchema,
    referenceNumber: z.string().trim().max(100).optional(),
    confirmed: z.boolean().optional(),
  })
  .strict();

export const createSaleSchema = z
  .object({
    storeId: uuidSchema,
    registerId: uuidSchema,
    warehouseId: uuidSchema.optional(),
    customerId: uuidSchema.nullable().optional(),
    items: z.array(saleItemSchema).min(1).max(500),
    payments: z.array(paymentSchema).min(1).max(20),
    discountCode: discountCodeSchema.optional(),
    discountAmount: moneySchema.optional(),
    note: optionalText(2000),
    idempotencyKey: z.string().trim().min(1).max(100).optional(),
    heldSaleId: uuidSchema.optional(),
  })
  .strict()
  .refine(
    (sale) => !(sale.discountCode && sale.discountAmount),
    'Provide either discountCode or discountAmount, not both',
  );

export const saleListQuerySchema = z
  .object({
    ...paginationFields,
    storeId: uuidSchema.optional(),
    registerId: uuidSchema.optional(),
    shiftId: uuidSchema.optional(),
    cashierId: uuidSchema.optional(),
    customerId: uuidSchema.optional(),
    status: z.enum(['DRAFT', 'COMPLETED', 'VOIDED', 'PARTIALLY_REFUNDED', 'REFUNDED']).optional(),
    soldFrom: z.coerce.date().optional(),
    soldTo: z.coerce.date().optional(),
    sortBy: z.enum(['soldAt', 'createdAt', 'totalAmount']).default('soldAt'),
  })
  .strict();

export const voidSaleSchema = z
  .object({
    reason: z.string().trim().min(1, 'Void reason is required').max(500),
  })
  .strict();

export type SaleItemInput = z.infer<typeof saleItemSchema>;
export type SalePaymentInput = z.infer<typeof paymentSchema>;
export type CreateSaleInput = z.infer<typeof createSaleSchema>;
export type SaleListQuery = z.infer<typeof saleListQuerySchema>;
export type VoidSaleInput = z.infer<typeof voidSaleSchema>;
