import { z } from 'zod';

import {
  booleanQuerySchema,
  codeSchema,
  hasAtLeastOneKey,
  optionalText,
  paginationFields,
  uuidSchema,
} from '../../utils/validation.js';

export const createRoleSchema = z
  .object({
    name: z.string().trim().min(1, 'Role name is required').max(100),
    code: codeSchema,
    description: optionalText(500),
  })
  .strict();

export const updateRoleSchema = z
  .object({
    name: z.string().trim().min(1).max(100),
    code: codeSchema,
    description: optionalText(500),
  })
  .partial()
  .strict()
  .refine(hasAtLeastOneKey, 'At least one field must be provided');

export const assignPermissionsSchema = z
  .object({ permissionIds: z.array(uuidSchema).max(500) })
  .strict();

export const roleListQuerySchema = z
  .object({
    ...paginationFields,
    isSystem: booleanQuerySchema,
    sortBy: z.enum(['createdAt', 'updatedAt', 'name', 'code']).default('createdAt'),
  })
  .strict();

export type CreateRoleInput = z.infer<typeof createRoleSchema>;
export type UpdateRoleInput = z.infer<typeof updateRoleSchema>;
export type RoleListQuery = z.infer<typeof roleListQuerySchema>;
