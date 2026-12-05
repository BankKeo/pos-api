import { env } from '../../config/env.js';
import { prisma } from '../../config/prisma.js';
import type { Role, User } from '../../generated/prisma/client.js';
import { AppError } from '../../utils/app-error.js';
import { verifyPassword } from '../../utils/password.js';
import {
  hashToken,
  signAccessToken,
  signRefreshToken,
  verifyRefreshToken,
} from '../../utils/tokens.js';
import type { LoginInput } from './auth.schemas.js';

export interface PublicUser {
  id: string;
  email: string;
  name: string;
  role: Role;
}

export interface AuthResult {
  accessToken: string;
  refreshToken: string;
  user: PublicUser;
}

type UserForToken = Pick<User, 'id' | 'role'>;

// Verified when the email is unknown so login latency does not reveal account existence.
const DUMMY_PASSWORD_HASH =
  '$argon2id$v=19$m=19456,t=2,p=1$0JUFeyr+XQFqczihpv1avg$8oeOJ+k4dO+CDSCJjSqGH+dbNXTiZU5Qg0+BQeNABGE';

interface TokenPair {
  accessToken: string;
  refreshToken: string;
}

function toPublicUser(user: Pick<User, 'id' | 'email' | 'name' | 'role'>): PublicUser {
  return {
    id: user.id,
    email: user.email,
    name: user.name,
    role: user.role,
  };
}

function refreshTokenExpiry(): Date {
  return new Date(Date.now() + env.JWT_REFRESH_TTL_SECONDS * 1000);
}

async function issueTokens(user: UserForToken): Promise<TokenPair> {
  const accessToken = signAccessToken(user);
  const refreshToken = signRefreshToken(user.id);

  await prisma.refreshToken.create({
    data: {
      userId: user.id,
      tokenHash: hashToken(refreshToken),
      expiresAt: refreshTokenExpiry(),
    },
  });

  return { accessToken, refreshToken };
}

export async function login(input: LoginInput): Promise<AuthResult> {
  const user = await prisma.user.findUnique({ where: { email: input.email } });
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

  const tokens = await issueTokens(user);

  return { ...tokens, user: toPublicUser(user) };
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
    include: { user: true },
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

  const accessToken = signAccessToken(storedToken.user);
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
    select: { id: true, email: true, name: true, role: true, isActive: true },
  });

  if (!user?.isActive) {
    throw new AppError(401, 'User account is not available', 'UNAUTHORIZED');
  }

  return toPublicUser(user);
}
