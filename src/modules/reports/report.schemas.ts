import { z } from 'zod';

import { booleanQuerySchema, paginationFields, uuidSchema } from '../../utils/validation.js';

const dateField = z
  .string()
  .trim()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'Date must use YYYY-MM-DD format');

const commonReportFields = {
  storeId: uuidSchema.optional(),
  cashierId: uuidSchema.optional(),
  registerId: uuidSchema.optional(),
  from: dateField.optional(),
  to: dateField.optional(),
};

const paymentMethodSchema = z.enum(['CASH', 'CARD', 'BANK_TRANSFER', 'QR_PAYMENT', 'OTHER']);

export const salesReportQuerySchema = z.object(commonReportFields).strict();

export const productSalesQuerySchema = z
  .object({
    ...commonReportFields,
    ...paginationFields,
    categoryId: uuidSchema.optional(),
    productId: uuidSchema.optional(),
    sortBy: z.enum(['quantity', 'revenue', 'name']).default('quantity'),
  })
  .strict();

export const categorySalesQuerySchema = z
  .object({
    ...commonReportFields,
    categoryId: uuidSchema.optional(),
  })
  .strict();

export const profitReportQuerySchema = z
  .object({
    ...commonReportFields,
    productId: uuidSchema.optional(),
    categoryId: uuidSchema.optional(),
  })
  .strict();

export const inventoryReportQuerySchema = z
  .object({
    storeId: uuidSchema.optional(),
    warehouseId: uuidSchema.optional(),
    productId: uuidSchema.optional(),
    categoryId: uuidSchema.optional(),
    lowStock: booleanQuerySchema,
    threshold: z.coerce.number().int().min(0).max(1_000_000).optional(),
    search: z.string().trim().max(200).optional(),
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(100).default(20),
    sortBy: z.enum(['product', 'quantity', 'value']).default('product'),
    sortOrder: z.enum(['asc', 'desc']).default('asc'),
  })
  .strict();

const stockMovementTypeSchema = z.enum([
  'PURCHASE',
  'SALE',
  'SALE_RETURN',
  'PURCHASE_RETURN',
  'TRANSFER_IN',
  'TRANSFER_OUT',
  'ADJUSTMENT_IN',
  'ADJUSTMENT_OUT',
  'OPENING_STOCK',
  'STOCK_COUNT',
]);

export const stockMovementReportQuerySchema = z
  .object({
    storeId: uuidSchema.optional(),
    warehouseId: uuidSchema.optional(),
    productId: uuidSchema.optional(),
    type: stockMovementTypeSchema.optional(),
    from: dateField.optional(),
    to: dateField.optional(),
  })
  .strict();

export const paymentReportQuerySchema = z
  .object({
    ...commonReportFields,
    method: paymentMethodSchema.optional(),
  })
  .strict();

export const cashierReportQuerySchema = z
  .object({
    storeId: uuidSchema.optional(),
    cashierId: uuidSchema.optional(),
    from: dateField.optional(),
    to: dateField.optional(),
  })
  .strict();

export const refundReportQuerySchema = z
  .object({
    ...commonReportFields,
    paymentMethod: paymentMethodSchema.optional(),
  })
  .strict();

export const dailySalesQuerySchema = z
  .object({
    storeId: uuidSchema.optional(),
    from: dateField.optional(),
    to: dateField.optional(),
  })
  .strict();

export const financialSummaryQuerySchema = z
  .object({
    ...commonReportFields,
    productId: uuidSchema.optional(),
    categoryId: uuidSchema.optional(),
  })
  .strict();

export const dailySummaryQuerySchema = z
  .object({
    storeId: uuidSchema.optional(),
    from: dateField.optional(),
    to: dateField.optional(),
  })
  .strict();

export type SalesReportQuery = z.infer<typeof salesReportQuerySchema>;
export type ProductSalesQuery = z.infer<typeof productSalesQuerySchema>;
export type CategorySalesQuery = z.infer<typeof categorySalesQuerySchema>;
export type ProfitReportQuery = z.infer<typeof profitReportQuerySchema>;
export type InventoryReportQuery = z.infer<typeof inventoryReportQuerySchema>;
export type StockMovementReportQuery = z.infer<typeof stockMovementReportQuerySchema>;
export type PaymentReportQuery = z.infer<typeof paymentReportQuerySchema>;
export type CashierReportQuery = z.infer<typeof cashierReportQuerySchema>;
export type RefundReportQuery = z.infer<typeof refundReportQuerySchema>;
export type DailySalesQuery = z.infer<typeof dailySalesQuerySchema>;
export type FinancialSummaryQuery = z.infer<typeof financialSummaryQuerySchema>;
export type DailySummaryQuery = z.infer<typeof dailySummaryQuerySchema>;
