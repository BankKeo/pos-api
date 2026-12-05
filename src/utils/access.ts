import type { AuthUser } from '../types/auth.js';
import { AppError } from './app-error.js';

export const STORE_MANAGE_PERMISSION = 'stores.manage';

export function hasPermission(user: AuthUser, code: string): boolean {
  return user.isSuperAdmin || user.permissions.includes(code);
}

export function hasAnyPermission(user: AuthUser, codes: string[]): boolean {
  return user.isSuperAdmin || codes.some((code) => user.permissions.includes(code));
}

export function hasAllPermissions(user: AuthUser, codes: string[]): boolean {
  return user.isSuperAdmin || codes.every((code) => user.permissions.includes(code));
}

export function hasAllStoreAccess(user: AuthUser): boolean {
  return user.isSuperAdmin || user.permissions.includes(STORE_MANAGE_PERMISSION);
}

export function canAccessStore(user: AuthUser, storeId: string): boolean {
  return hasAllStoreAccess(user) || user.storeIds.includes(storeId);
}

export function assertStoreAccess(user: AuthUser, storeId: string): void {
  if (!canAccessStore(user, storeId)) {
    throw new AppError(403, 'You do not have access to this store', 'STORE_ACCESS_DENIED');
  }
}

export function assertCanGrantPermissions(user: AuthUser, permissionCodes: string[]): void {
  if (!hasAllPermissions(user, permissionCodes)) {
    throw new AppError(
      403,
      'You cannot grant permissions that you do not possess',
      'PRIVILEGE_ESCALATION',
    );
  }
}
