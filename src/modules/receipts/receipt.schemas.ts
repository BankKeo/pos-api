import { z } from 'zod';

import { booleanQuerySchema, uuidSchema } from '../../utils/validation.js';

export const receiptParamSchema = z.object({ saleId: uuidSchema }).strict();

export const receiptQuerySchema = z
  .object({
    reprint: booleanQuerySchema,
  })
  .strict();

export type ReceiptQuery = z.infer<typeof receiptQuerySchema>;
