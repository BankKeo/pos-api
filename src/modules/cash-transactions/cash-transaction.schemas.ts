import { z } from 'zod';

import { moneySchema, optionalText, paginationFields, uuidSchema } from '../../utils/validation.js';

const positiveMoneySchema = moneySchema.refine(
  (value) => value.gt(0),
  'Amount must be greater than zero',
);

export const createCashTransactionSchema = z
  .object({
    storeId: uuidSchema,
    registerId: uuidSchema.optional(),
    type: z.enum(['CASH_IN', 'CASH_OUT']),
    amount: positiveMoneySchema,
    reason: z.string().trim().min(1, 'Reason is required').max(500),
    note: optionalText(2000),
  })
  .strict();

export const cashTransactionListQuerySchema = z
  .object({
    ...paginationFields,
    storeId: uuidSchema.optional(),
    registerId: uuidSchema.optional(),
    type: z.enum(['CASH_IN', 'CASH_OUT']).optional(),
    createdBy: uuidSchema.optional(),
    createdFrom: z.coerce.date().optional(),
    createdTo: z.coerce.date().optional(),
    sortBy: z.enum(['createdAt', 'amount']).default('createdAt'),
  })
  .strict();

export type CreateCashTransactionInput = z.infer<typeof createCashTransactionSchema>;
export type CashTransactionListQuery = z.infer<typeof cashTransactionListQuerySchema>;
