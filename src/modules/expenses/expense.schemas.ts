import { z } from 'zod';

import {
  hasAtLeastOneKey,
  moneySchema,
  paginationFields,
  uuidSchema,
} from '../../utils/validation.js';

const positiveMoneySchema = moneySchema.refine(
  (value) => value.gt(0),
  'Amount must be greater than zero',
);

const paymentMethodSchema = z.enum(['CASH', 'CARD', 'BANK_TRANSFER', 'QR_PAYMENT', 'OTHER']);

const expenseDateSchema = z
  .string()
  .trim()
  .min(1)
  .max(40)
  .refine(
    (value) => /^\d{4}-\d{2}-\d{2}$/.test(value) || !Number.isNaN(Date.parse(value)),
    'Expense date must be YYYY-MM-DD or an ISO date-time',
  );

const expenseFields = {
  storeId: uuidSchema,
  categoryId: uuidSchema,
  paymentMethod: paymentMethodSchema,
  expenseDate: expenseDateSchema,
  description: z.string().trim().min(1, 'Description is required').max(1000),
  referenceNumber: z.string().trim().max(100).optional(),
  amount: positiveMoneySchema,
};

export const createExpenseSchema = z.object(expenseFields).strict();

export const updateExpenseSchema = z
  .object(expenseFields)
  .partial()
  .strict()
  .refine(hasAtLeastOneKey, 'At least one field must be provided');

export const expenseListQuerySchema = z
  .object({
    ...paginationFields,
    storeId: uuidSchema.optional(),
    categoryId: uuidSchema.optional(),
    paymentMethod: paymentMethodSchema.optional(),
    from: z
      .string()
      .trim()
      .regex(/^\d{4}-\d{2}-\d{2}$/, 'Date must use YYYY-MM-DD format')
      .optional(),
    to: z
      .string()
      .trim()
      .regex(/^\d{4}-\d{2}-\d{2}$/, 'Date must use YYYY-MM-DD format')
      .optional(),
    sortBy: z.enum(['expenseDate', 'createdAt', 'amount']).default('expenseDate'),
  })
  .strict();

export type CreateExpenseInput = z.infer<typeof createExpenseSchema>;
export type UpdateExpenseInput = z.infer<typeof updateExpenseSchema>;
export type ExpenseListQuery = z.infer<typeof expenseListQuerySchema>;
