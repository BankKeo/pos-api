import { z } from 'zod';

import { paginationFields, uuidSchema } from '../../utils/validation.js';

export const auditLogListQuerySchema = z
  .object({
    ...paginationFields,
    module: z.string().trim().max(50).optional(),
    action: z.string().trim().max(50).optional(),
    userId: uuidSchema.optional(),
    storeId: uuidSchema.optional(),
    createdFrom: z.coerce.date().optional(),
    createdTo: z.coerce.date().optional(),
  })
  .strict();

export type AuditLogListQuery = z.infer<typeof auditLogListQuerySchema>;
