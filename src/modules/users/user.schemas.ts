import { z } from 'zod';

import {
  booleanQuerySchema,
  emailSchema,
  hasAtLeastOneKey,
  nullablePhoneSchema,
  paginationFields,
  passwordSchema,
  usernameSchema,
  uuidSchema,
} from '../../utils/validation.js';

const userFields = {
  name: z.string().trim().min(1, 'Name is required').max(150),
  username: usernameSchema,
  email: emailSchema,
  password: passwordSchema,
  phone: nullablePhoneSchema,
  isActive: z.boolean().optional(),
  defaultStoreId: uuidSchema.nullable().optional(),
  roleIds: z.array(uuidSchema).min(1, 'At least one role is required').max(20),
  storeIds: z.array(uuidSchema).max(100).optional(),
};

export const createUserSchema = z.object(userFields).strict();

export const updateUserSchema = z
  .object({
    name: userFields.name,
    username: userFields.username,
    email: userFields.email,
    phone: userFields.phone,
    isActive: userFields.isActive,
    defaultStoreId: userFields.defaultStoreId,
    roleIds: z.array(uuidSchema).min(1, 'At least one role is required').max(20).optional(),
    storeIds: z.array(uuidSchema).max(100).optional(),
  })
  .partial()
  .strict()
  .refine(hasAtLeastOneKey, 'At least one field must be provided');

export const resetUserPasswordSchema = z.object({ newPassword: passwordSchema }).strict();

export const userListQuerySchema = z
  .object({
    ...paginationFields,
    isActive: booleanQuerySchema,
    roleId: uuidSchema.optional(),
    storeId: uuidSchema.optional(),
    sortBy: z
      .enum(['createdAt', 'updatedAt', 'name', 'username', 'email', 'lastLoginAt'])
      .default('createdAt'),
  })
  .strict();

export type CreateUserInput = z.infer<typeof createUserSchema>;
export type UpdateUserInput = z.infer<typeof updateUserSchema>;
export type ResetUserPasswordInput = z.infer<typeof resetUserPasswordSchema>;
export type UserListQuery = z.infer<typeof userListQuerySchema>;
