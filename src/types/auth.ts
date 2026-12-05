export interface AuthUser {
  id: string;
  name: string;
  username: string;
  email: string;
  isSuperAdmin: boolean;
  roles: string[];
  permissions: string[];
  storeIds: string[];
}
