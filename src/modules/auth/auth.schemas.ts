import { z } from 'zod';

export const loginSchema = z.object({
  email: z
    .email('Invalid email address')
    .max(254)
    .transform((email) => email.trim().toLowerCase()),
  password: z.string().min(8, 'Password must be at least 8 characters').max(128),
});

export type LoginInput = z.infer<typeof loginSchema>;

export const refreshTokenSchema = z.object({
  refreshToken: z.string().min(1, 'Refresh token is required').max(4096),
});

export type RefreshTokenInput = z.infer<typeof refreshTokenSchema>;
