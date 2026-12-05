import { describe, expect, it } from 'vitest';

import type { AuthUser } from '../src/types/auth.js';
import {
  assertCanGrantPermissions,
  assertStoreAccess,
  canAccessStore,
  hasAllPermissions,
  hasPermission,
} from '../src/utils/access.js';

const storeA = '11111111-1111-4111-8111-111111111111';
const storeB = '22222222-2222-4222-8222-222222222222';

function user(overrides: Partial<AuthUser> = {}): AuthUser {
  return {
    id: '33333333-3333-4333-8333-333333333333',
    name: 'Test User',
    username: 'tester',
    email: 'tester@example.com',
    isSuperAdmin: false,
    roles: ['MANAGER'],
    permissions: ['users.view', 'stores.view'],
    storeIds: [storeA],
    ...overrides,
  };
}

describe('authorization helpers', () => {
  it('checks explicit permissions', () => {
    expect(hasPermission(user(), 'users.view')).toBe(true);
    expect(hasPermission(user(), 'users.delete')).toBe(false);
  });

  it('treats super admins as having every permission', () => {
    const admin = user({ isSuperAdmin: true, roles: ['SUPER_ADMIN'], permissions: [] });

    expect(hasPermission(admin, 'users.delete')).toBe(true);
    expect(hasAllPermissions(admin, ['anything.at.all'])).toBe(true);
  });

  it('limits store access to assigned stores', () => {
    expect(canAccessStore(user(), storeA)).toBe(true);
    expect(canAccessStore(user(), storeB)).toBe(false);
    expect(() => assertStoreAccess(user(), storeB)).toThrow('do not have access');
  });

  it('grants all stores to users with the store management permission', () => {
    const manager = user({ permissions: ['stores.manage'] });

    expect(canAccessStore(manager, storeB)).toBe(true);
  });

  it('prevents granting permissions the actor does not possess', () => {
    expect(() => assertCanGrantPermissions(user(), ['users.view', 'users.delete'])).toThrow(
      'cannot grant permissions',
    );
  });

  it('allows granting permissions the actor already possesses', () => {
    expect(() => assertCanGrantPermissions(user(), ['users.view', 'stores.view'])).not.toThrow();
  });
});
