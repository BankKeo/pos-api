import { z } from 'zod';

import { AppError } from '../../utils/app-error.js';
import { uuidSchema } from '../../utils/validation.js';

export const settingValueSchemas = {
  'app.name': z.string().trim().min(1).max(120),
  'app.currency': z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^[A-Z]{3}$/, 'Currency must be a three-letter ISO code'),
  'app.timezone': z.string().trim().min(1).max(64),
  'app.dateFormat': z.string().trim().min(1).max(40),
  'app.timeFormat': z.enum(['12h', '24h']),
  'app.defaultTaxId': uuidSchema.nullable(),
  'receipt.footer': z.string().max(500),
  'inventory.lowStockThreshold': z.coerce.number().int().min(0).max(1_000_000),
} as const;

export type SettingKey = keyof typeof settingValueSchemas;

export const DEFAULT_SETTINGS: Record<SettingKey, unknown> = {
  'app.name': 'Coffee POS',
  'app.currency': 'USD',
  'app.timezone': 'UTC',
  'app.dateFormat': 'YYYY-MM-DD',
  'app.timeFormat': '24h',
  'app.defaultTaxId': null,
  'receipt.footer': '',
  'inventory.lowStockThreshold': 5,
};

export function isSettingKey(key: string): key is SettingKey {
  return Object.hasOwn(settingValueSchemas, key);
}

export function validateSettingValues(input: Record<string, unknown>): Record<string, unknown> {
  const output: Record<string, unknown> = {};

  for (const [key, value] of Object.entries(input)) {
    if (!isSettingKey(key)) {
      throw new AppError(400, `Unknown setting: ${key}`, 'INVALID_SETTING');
    }

    const result = settingValueSchemas[key].safeParse(value);

    if (!result.success) {
      throw new AppError(400, `Invalid value for setting: ${key}`, 'INVALID_SETTING', {
        path: key,
        message: result.error.issues[0]?.message ?? 'Invalid value',
      });
    }

    output[key] = result.data;
  }

  return output;
}
