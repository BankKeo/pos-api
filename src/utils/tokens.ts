import { createHash, randomUUID } from 'node:crypto';

import jwt, { type JwtPayload } from 'jsonwebtoken';

import { env } from '../config/env.js';
import type { Role } from '../generated/prisma/client.js';

const ISSUER = 'coffee-pos-api';
const AUDIENCE = 'coffee-pos-client';
const ROLES: readonly Role[] = ['ADMIN', 'MANAGER', 'CASHIER'];

export interface AccessTokenPayload {
  sub: string;
  role: Role;
  type: 'access';
}

export interface RefreshTokenPayload {
  sub: string;
  type: 'refresh';
}

function sign(payload: object, secret: string, expiresInSeconds: number): string {
  return jwt.sign(payload, secret, {
    expiresIn: expiresInSeconds,
    issuer: ISSUER,
    audience: AUDIENCE,
    jwtid: randomUUID(),
  });
}

function decode(token: string, secret: string): JwtPayload {
  const decoded = jwt.verify(token, secret, { issuer: ISSUER, audience: AUDIENCE });

  if (typeof decoded !== 'object' || decoded === null) {
    throw new jwt.JsonWebTokenError('Invalid token payload');
  }

  return decoded;
}

export function signAccessToken(user: { id: string; role: Role }): string {
  const payload: AccessTokenPayload = {
    sub: user.id,
    role: user.role,
    type: 'access',
  };

  return sign(payload, env.JWT_ACCESS_SECRET, env.JWT_ACCESS_TTL_SECONDS);
}

export function signRefreshToken(userId: string): string {
  const payload: RefreshTokenPayload = { sub: userId, type: 'refresh' };

  return sign(payload, env.JWT_REFRESH_SECRET, env.JWT_REFRESH_TTL_SECONDS);
}

export function verifyAccessToken(token: string): AccessTokenPayload {
  const payload = decode(token, env.JWT_ACCESS_SECRET);

  if (
    payload.type !== 'access' ||
    typeof payload.sub !== 'string' ||
    !ROLES.includes(payload.role as Role)
  ) {
    throw new jwt.JsonWebTokenError('Invalid access token payload');
  }

  return { sub: payload.sub, role: payload.role as Role, type: 'access' };
}

export function verifyRefreshToken(token: string): RefreshTokenPayload {
  const payload = decode(token, env.JWT_REFRESH_SECRET);

  if (payload.type !== 'refresh' || typeof payload.sub !== 'string') {
    throw new jwt.JsonWebTokenError('Invalid refresh token payload');
  }

  return { sub: payload.sub, type: 'refresh' };
}

export function hashToken(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}
