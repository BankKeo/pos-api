import { env } from '../../config/env.js';
import { prisma } from '../../config/prisma.js';
import type { AuthUser } from '../../types/auth.js';
import { AppError } from '../../utils/app-error.js';
import { recordAudit } from '../../utils/audit.js';
import { hashPassword, verifyPassword } from '../../utils/password.js';
import {
  hashToken,
  signAccessToken,
  signRefreshToken,
  verifyRefreshToken,
} from '../../utils/tokens.js';
import {
  toAuthUser,
  toPublicUser,
  userAccessInclude,
  type PublicUser,
} from '../users/user.select.js';
import type { ChangePasswordInput, LoginInput } from './auth.schemas.js';

export interface AuthResult {
  accessToken: string;
  refreshToken: string;
  user: PublicUser;
}

// Verified when the email is unknown so login latency does not reveal account existence.
const DUMMY_PASSWORD_HASH =
  '$argon2id$v=19$m=19456,t=2,p=1$0JUFeyr+XQFqczihpv1avg$8oeOJ+k4dO+CDSCJjSqGH+dbNXTiZU5Qg0+BQeNABGE';

interface TokenPair {
  accessToken: string;
  refreshToken: string;
}

function refreshTokenExpiry(): Date {
  return new Date(Date.now() + env.JWT_REFRESH_TTL_SECONDS * 1000);
}

async function issueTokens(userId: string): Promise<TokenPair> {
  const accessToken = signAccessToken(userId);
  const refreshToken = signRefreshToken(userId);

  await prisma.refreshToken.create({
    data: {
      userId,
      tokenHash: hashToken(refreshToken),
      expiresAt: refreshTokenExpiry(),
    },
  });

  return { accessToken, refreshToken };
}

export async function login(input: LoginInput, ipAddress?: string): Promise<AuthResult> {
  const user = await prisma.user.findUnique({
    where: { email: input.email },
    include: userAccessInclude,
  });

  const passwordMatches = await verifyPassword(
    user?.passwordHash ?? DUMMY_PASSWORD_HASH,
    input.password,
  );

  if (!user || !passwordMatches) {
    throw new AppError(401, 'Invalid email or password', 'INVALID_CREDENTIALS');
  }

  if (!user.isActive) {
    throw new AppError(403, 'Account is disabled', 'ACCOUNT_DISABLED');
  }

  const tokens = await issueTokens(user.id);
  const lastLoginAt = new Date();

  await prisma.user.update({ where: { id: user.id }, data: { lastLoginAt } });

  await recordAudit({
    actorId: user.id,
    action: 'login',
    module: 'auth',
    entityType: 'User',
    entityId: user.id,
    ipAddress,
  });

  return {
    ...tokens,
    user: toPublicUser({ ...user, lastLoginAt }),
  };
}

export async function refresh(refreshToken: string): Promise<AuthResult> {
  let userId: string;

  try {
    userId = verifyRefreshToken(refreshToken).sub;
  } catch {
    throw new AppError(401, 'Invalid or expired refresh token', 'INVALID_REFRESH_TOKEN');
  }

  const storedToken = await prisma.refreshToken.findUnique({
    where: { tokenHash: hashToken(refreshToken) },
    include: { user: { include: userAccessInclude } },
  });

  const isExpired = storedToken ? storedToken.expiresAt.getTime() <= Date.now() : false;

  if (
    !storedToken ||
    storedToken.userId !== userId ||
    storedToken.revokedAt !== null ||
    isExpired
  ) {
    throw new AppError(401, 'Invalid or expired refresh token', 'INVALID_REFRESH_TOKEN');
  }

  if (!storedToken.user.isActive) {
    throw new AppError(403, 'Account is disabled', 'ACCOUNT_DISABLED');
  }

  const accessToken = signAccessToken(storedToken.user.id);
  const newRefreshToken = signRefreshToken(storedToken.user.id);

  await prisma.$transaction(async (tx) => {
    const revoked = await tx.refreshToken.updateMany({
      where: { id: storedToken.id, revokedAt: null },
      data: { revokedAt: new Date() },
    });

    if (revoked.count !== 1) {
      throw new AppError(401, 'Refresh token has already been used', 'INVALID_REFRESH_TOKEN');
    }

    await tx.refreshToken.create({
      data: {
        userId: storedToken.user.id,
        tokenHash: hashToken(newRefreshToken),
        expiresAt: refreshTokenExpiry(),
      },
    });
  });

  return {
    accessToken,
    refreshToken: newRefreshToken,
    user: toPublicUser(storedToken.user),
  };
}

export async function logout(refreshToken: string): Promise<void> {
  await prisma.refreshToken.updateMany({
    where: { tokenHash: hashToken(refreshToken), revokedAt: null },
    data: { revokedAt: new Date() },
  });
}

export async function getCurrentUser(userId: string): Promise<PublicUser> {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    include: userAccessInclude,
  });

  if (!user?.isActive) {
    throw new AppError(401, 'User account is not available', 'UNAUTHORIZED');
  }

  return toPublicUser(user);
}

export async function buildAuthUser(userId: string): Promise<AuthUser | null> {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    include: userAccessInclude,
  });

  if (!user?.isActive) {
    return null;
  }

  return toAuthUser(user);
}

export async function changePassword(
  userId: string,
  input: ChangePasswordInput,
  ipAddress?: string,
): Promise<void> {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { id: true, passwordHash: true, isActive: true },
  });

  if (!user?.isActive) {
    throw new AppError(401, 'User account is not available', 'UNAUTHORIZED');
  }

  const currentPasswordMatches = await verifyPassword(user.passwordHash, input.currentPassword);

  if (!currentPasswordMatches) {
    throw new AppError(400, 'Current password is incorrect', 'INVALID_PASSWORD');
  }

  const passwordHash = await hashPassword(input.newPassword);

  await prisma.$transaction([
    prisma.user.update({ where: { id: user.id }, data: { passwordHash } }),
    prisma.refreshToken.updateMany({
      where: { userId: user.id, revokedAt: null },
      data: { revokedAt: new Date() },
    }),
  ]);

  await recordAudit({
    actorId: user.id,
    action: 'change_password',
    module: 'auth',
    entityType: 'User',
    entityId: user.id,
    ipAddress,
  });
}
