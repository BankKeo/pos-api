import { z } from 'zod';

import { uuidSchema } from '../../utils/validation.js';

export const updateSettingsSchema = z
  .object({
    settings: z.record(z.string(), z.unknown()),
  })
  .strict()
  .refine((input) => Object.keys(input.settings).length > 0, {
    message: 'At least one setting must be provided',
    path: ['settings'],
  });

export const storeSettingParamsSchema = z.object({ storeId: uuidSchema }).strict();

export type UpdateSettingsInput = z.infer<typeof updateSettingsSchema>;
