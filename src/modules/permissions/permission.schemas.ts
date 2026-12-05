import { z } from 'zod';

import {
  codeSchema,
  hasAtLeastOneKey,
  optionalText,
  paginationFields,
} from '../../utils/validation.js';

const permissionFields = {
  name: z.string().trim().min(1, 'Permission name is required').max(120),
  code: z
    .string()
    .trim()
    .toLowerCase()
    .min(3, 'Permission code must be at least 3 characters')
    .max(100)
    .regex(/^[a-z0-9]+(\.[a-z0-9_]+)+$/, 'Permission code must look like module.action'),
  module: codeSchema,
  description: optionalText(500),
};

export const createPermissionSchema = z.object(permissionFields).strict();

export const updatePermissionSchema = z
  .object(permissionFields)
  .partial()
  .strict()
  .refine(hasAtLeastOneKey, 'At least one field must be provided');

export const permissionListQuerySchema = z
  .object({
    ...paginationFields,
    module: z.string().trim().toUpperCase().max(50).optional(),
    sortBy: z.enum(['createdAt', 'updatedAt', 'name', 'code', 'module']).default('module'),
  })
  .strict();

export type CreatePermissionInput = z.infer<typeof createPermissionSchema>;
export type UpdatePermissionInput = z.infer<typeof updatePermissionSchema>;
export type PermissionListQuery = z.infer<typeof permissionListQuerySchema>;
