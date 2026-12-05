import { z } from 'zod';

import { paginationFields, uuidSchema } from '../../utils/validation.js';

export const paymentListQuerySchema = z
  .object({
    ...paginationFields,
    saleId: uuidSchema.optional(),
    method: z.enum(['CASH', 'CARD', 'BANK_TRANSFER', 'QR_PAYMENT', 'OTHER']).optional(),
    status: z.enum(['PENDING', 'COMPLETED', 'FAILED', 'REFUNDED', 'PARTIALLY_REFUNDED']).optional(),
    paidFrom: z.coerce.date().optional(),
    paidTo: z.coerce.date().optional(),
    sortBy: z.enum(['createdAt', 'paidAt', 'amount']).default('createdAt'),
  })
  .strict();

export type PaymentListQuery = z.infer<typeof paymentListQuerySchema>;
