import { z } from 'zod';

import { Prisma } from '../generated/prisma/client.js';

export const uuidSchema = z.uuid('Invalid identifier');

export const idParamSchema = z.object({ id: uuidSchema }).strict();

export const emailSchema = z
  .string()
  .trim()
  .toLowerCase()
  .pipe(z.email('Invalid email address').max(254));

export const optionalEmailSchema = z
  .string()
  .trim()
  .toLowerCase()
  .pipe(z.email('Invalid email address').max(254))
  .optional();

export const nullableEmailSchema = z
  .string()
  .trim()
  .toLowerCase()
  .pipe(z.email('Invalid email address').max(254))
  .nullable()
  .optional();

export const codeSchema = z
  .string()
  .trim()
  .min(1, 'Code is required')
  .max(50, 'Code must be at most 50 characters')
  .regex(/^[A-Za-z0-9_-]+$/, 'Code may only contain letters, numbers, dashes and underscores')
  .transform((value) => value.toUpperCase());

export const usernameSchema = z
  .string()
  .trim()
  .toLowerCase()
  .min(3, 'Username must be at least 3 characters')
  .max(50, 'Username must be at most 50 characters')
  .regex(
    /^[a-z0-9._-]+$/,
    'Username may only contain letters, numbers, dots, dashes and underscores',
  );

export const passwordSchema = z
  .string()
  .min(12, 'Password must be at least 12 characters')
  .max(128, 'Password must be at most 128 characters');

export const phoneSchema = z.string().trim().max(30).optional();
export const nullablePhoneSchema = z.string().trim().max(30).nullable().optional();

export const optionalText = (max: number) => z.string().trim().max(max).optional();
export const nullableText = (max: number) => z.string().trim().max(max).nullable().optional();

const MONEY_PATTERN = /^\d{1,10}(\.\d{1,2})?$/;
const RATE_PATTERN = /^\d{1,8}(\.\d{1,4})?$/;
const QUANTITY_PATTERN = /^\d{1,14}(\.\d{1,4})?$/;

function decimalFromInput(max: number, pattern: RegExp) {
  return z
    .union([
      z.string().trim().regex(pattern, 'Must be a valid non-negative decimal value'),
      z.number().finite().nonnegative().max(max),
    ])
    .transform((value) => new Prisma.Decimal(value))
    .refine((value) => value.gte(0) && value.lte(max), {
      message: `Value must be between 0 and ${max}`,
    });
}

export const moneySchema = decimalFromInput(9_999_999_999.99, MONEY_PATTERN);

export const taxRateSchema = decimalFromInput(99_999_999.9999, RATE_PATTERN);

export const quantitySchema = decimalFromInput(999_999_999_999, QUANTITY_PATTERN);

export const positiveQuantitySchema = quantitySchema.refine(
  (value) => value.gt(0),
  'Quantity must be greater than zero',
);

export const booleanQuerySchema = z
  .enum(['true', 'false'])
  .transform((value) => value === 'true')
  .optional();

export const sortOrderSchema = z.enum(['asc', 'desc']).default('desc');

export const paginationFields = {
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  search: z.string().trim().max(200).optional(),
  sortOrder: sortOrderSchema,
};

export function hasAtLeastOneKey(value: object): boolean {
  return Object.keys(value).length > 0;
}
