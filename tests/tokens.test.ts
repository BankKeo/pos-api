import { describe, expect, it } from 'vitest';

import {
  hashToken,
  signAccessToken,
  signRefreshToken,
  verifyAccessToken,
  verifyRefreshToken,
} from '../src/utils/tokens.js';

const userId = '3f2f3a1e-8c8f-4b9e-9f0e-8f0e7f3c2a11';

describe('token utilities', () => {
  it('signs and verifies access tokens', () => {
    const token = signAccessToken({ id: userId, role: 'ADMIN' });

    expect(verifyAccessToken(token)).toMatchObject({
      sub: userId,
      role: 'ADMIN',
      type: 'access',
    });
  });

  it('signs and verifies refresh tokens', () => {
    const token = signRefreshToken(userId);

    expect(verifyRefreshToken(token)).toEqual({ sub: userId, type: 'refresh' });
  });

  it('does not accept one token type in place of the other', () => {
    const accessToken = signAccessToken({ id: userId, role: 'CASHIER' });
    const refreshToken = signRefreshToken(userId);

    expect(() => verifyRefreshToken(accessToken)).toThrow();
    expect(() => verifyAccessToken(refreshToken)).toThrow();
  });

  it('rejects tampered tokens', () => {
    const token = signAccessToken({ id: userId, role: 'MANAGER' });

    expect(() => verifyAccessToken(`${token}tampered`)).toThrow();
  });

  it('hashes refresh tokens deterministically without exposing the token', () => {
    const token = 'refresh-token-value';

    expect(hashToken(token)).toBe(hashToken(token));
    expect(hashToken(token)).toHaveLength(64);
    expect(hashToken(token)).not.toContain(token);
  });
});
