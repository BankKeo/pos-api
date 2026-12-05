import { z } from 'zod';

import { moneySchema, optionalText, paginationFields, uuidSchema } from '../../utils/validation.js';

export const openShiftSchema = z
  .object({
    registerId: uuidSchema,
    openingCash: moneySchema,
    note: optionalText(2000),
  })
  .strict();

export const closeShiftSchema = z
  .object({
    actualCash: moneySchema,
    note: optionalText(2000),
  })
  .strict();

export const shiftListQuerySchema = z
  .object({
    ...paginationFields,
    storeId: uuidSchema.optional(),
    registerId: uuidSchema.optional(),
    cashierId: uuidSchema.optional(),
    status: z.enum(['OPEN', 'CLOSED']).optional(),
    openedFrom: z.coerce.date().optional(),
    openedTo: z.coerce.date().optional(),
    sortBy: z.enum(['openedAt', 'createdAt', 'updatedAt']).default('openedAt'),
  })
  .strict();

export type OpenShiftInput = z.infer<typeof openShiftSchema>;
export type CloseShiftInput = z.infer<typeof closeShiftSchema>;
export type ShiftListQuery = z.infer<typeof shiftListQuerySchema>;
