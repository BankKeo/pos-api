import { PrismaPg } from '@prisma/adapter-pg';
import dotenv from 'dotenv';

import { DEFAULT_SETTINGS } from '../src/modules/settings/setting.keys.js';
import type { Prisma } from '../src/generated/prisma/client.js';
import { PrismaClient } from '../src/generated/prisma/client.js';
import { hashPassword } from '../src/utils/password.js';

dotenv.config({ quiet: true });

const adminEmail = (process.env.SEED_ADMIN_EMAIL ?? 'admin@coffee-pos.local').trim().toLowerCase();
const adminUsername = (process.env.SEED_ADMIN_USERNAME ?? 'admin').trim().toLowerCase();
const adminPassword = process.env.SEED_ADMIN_PASSWORD;
const adminName = process.env.SEED_ADMIN_NAME?.trim() || 'Store Admin';
const storeCode = (process.env.SEED_STORE_CODE ?? 'MAIN').trim().toUpperCase();
const storeName = process.env.SEED_STORE_NAME?.trim() || 'Main Store';
const databaseUrl = process.env.DATABASE_URL;

if (!adminPassword || adminPassword.length < 12) {
  console.error(
    'SEED_ADMIN_PASSWORD must be set to at least 12 characters. Copy .env.example to .env and update it.',
  );
  process.exit(1);
}

if (!databaseUrl) {
  console.error('DATABASE_URL must be set before seeding the database.');
  process.exit(1);
}

const seedPassword: string = adminPassword;
const adapter = new PrismaPg({ connectionString: databaseUrl });
const prisma = new PrismaClient({ adapter });

interface PermissionSeed {
  code: string;
  name: string;
  module: string;
  description: string;
}

const permissions: PermissionSeed[] = [
  { code: 'users.view', name: 'View users', module: 'USERS', description: 'List and view users' },
  {
    code: 'users.create',
    name: 'Create users',
    module: 'USERS',
    description: 'Create user accounts',
  },
  {
    code: 'users.update',
    name: 'Update users',
    module: 'USERS',
    description: 'Update users, roles and stores',
  },
  {
    code: 'users.delete',
    name: 'Delete users',
    module: 'USERS',
    description: 'Delete user accounts',
  },
  { code: 'roles.view', name: 'View roles', module: 'ROLES', description: 'List and view roles' },
  {
    code: 'roles.manage',
    name: 'Manage roles',
    module: 'ROLES',
    description: 'Create, update and delete roles',
  },
  {
    code: 'permissions.view',
    name: 'View permissions',
    module: 'PERMISSIONS',
    description: 'List and view permissions',
  },
  {
    code: 'permissions.manage',
    name: 'Manage permissions',
    module: 'PERMISSIONS',
    description: 'Create, update and delete permissions',
  },
  {
    code: 'stores.view',
    name: 'View stores',
    module: 'STORES',
    description: 'List and view stores',
  },
  {
    code: 'stores.manage',
    name: 'Manage stores',
    module: 'STORES',
    description: 'Create, update and deactivate stores',
  },
  {
    code: 'customers.view',
    name: 'View customers',
    module: 'CUSTOMERS',
    description: 'List and view customers',
  },
  {
    code: 'customers.create',
    name: 'Create customers',
    module: 'CUSTOMERS',
    description: 'Create customers',
  },
  {
    code: 'customers.update',
    name: 'Update customers',
    module: 'CUSTOMERS',
    description: 'Update customers',
  },
  {
    code: 'customers.delete',
    name: 'Delete customers',
    module: 'CUSTOMERS',
    description: 'Delete customers',
  },
  {
    code: 'suppliers.view',
    name: 'View suppliers',
    module: 'SUPPLIERS',
    description: 'List and view suppliers',
  },
  {
    code: 'suppliers.create',
    name: 'Create suppliers',
    module: 'SUPPLIERS',
    description: 'Create suppliers',
  },
  {
    code: 'suppliers.update',
    name: 'Update suppliers',
    module: 'SUPPLIERS',
    description: 'Update suppliers',
  },
  {
    code: 'suppliers.delete',
    name: 'Delete suppliers',
    module: 'SUPPLIERS',
    description: 'Delete suppliers',
  },
  {
    code: 'categories.view',
    name: 'View categories',
    module: 'CATEGORIES',
    description: 'List and view categories',
  },
  {
    code: 'categories.create',
    name: 'Create categories',
    module: 'CATEGORIES',
    description: 'Create categories',
  },
  {
    code: 'categories.update',
    name: 'Update categories',
    module: 'CATEGORIES',
    description: 'Update categories',
  },
  {
    code: 'categories.delete',
    name: 'Delete categories',
    module: 'CATEGORIES',
    description: 'Delete categories',
  },
  {
    code: 'brands.view',
    name: 'View brands',
    module: 'BRANDS',
    description: 'List and view brands',
  },
  { code: 'brands.create', name: 'Create brands', module: 'BRANDS', description: 'Create brands' },
  { code: 'brands.update', name: 'Update brands', module: 'BRANDS', description: 'Update brands' },
  { code: 'brands.delete', name: 'Delete brands', module: 'BRANDS', description: 'Delete brands' },
  { code: 'units.view', name: 'View units', module: 'UNITS', description: 'List and view units' },
  { code: 'units.create', name: 'Create units', module: 'UNITS', description: 'Create units' },
  { code: 'units.update', name: 'Update units', module: 'UNITS', description: 'Update units' },
  { code: 'units.delete', name: 'Delete units', module: 'UNITS', description: 'Delete units' },
  {
    code: 'products.view',
    name: 'View products',
    module: 'PRODUCTS',
    description: 'List and view products',
  },
  {
    code: 'products.create',
    name: 'Create products',
    module: 'PRODUCTS',
    description: 'Create products',
  },
  {
    code: 'products.update',
    name: 'Update products',
    module: 'PRODUCTS',
    description: 'Update products',
  },
  {
    code: 'products.delete',
    name: 'Delete products',
    module: 'PRODUCTS',
    description: 'Delete products',
  },
  { code: 'taxes.view', name: 'View taxes', module: 'TAXES', description: 'List and view taxes' },
  { code: 'taxes.create', name: 'Create taxes', module: 'TAXES', description: 'Create taxes' },
  { code: 'taxes.update', name: 'Update taxes', module: 'TAXES', description: 'Update taxes' },
  { code: 'taxes.delete', name: 'Delete taxes', module: 'TAXES', description: 'Delete taxes' },
  {
    code: 'settings.view',
    name: 'View settings',
    module: 'SETTINGS',
    description: 'View application and store settings',
  },
  {
    code: 'settings.manage',
    name: 'Manage settings',
    module: 'SETTINGS',
    description: 'Change application and store settings',
  },
  {
    code: 'audit.view',
    name: 'View audit log',
    module: 'AUDIT',
    description: 'View administrative audit events',
  },
  {
    code: 'reports.view',
    name: 'View reports',
    module: 'REPORTS',
    description: 'View business reports',
  },
];

interface RoleSeed {
  code: string;
  name: string;
  description: string;
  permissionCodes: string[] | 'ALL';
}

const allPermissionCodes = permissions.map((permission) => permission.code);

const roles: RoleSeed[] = [
  {
    code: 'SUPER_ADMIN',
    name: 'Super Admin',
    description: 'Full access to every resource',
    permissionCodes: 'ALL',
  },
  {
    code: 'ADMIN',
    name: 'Admin',
    description: 'Administrative access to the business',
    permissionCodes: 'ALL',
  },
  {
    code: 'MANAGER',
    name: 'Manager',
    description: 'Manages store operations, catalog and staff visibility',
    permissionCodes: [
      'stores.view',
      'users.view',
      'roles.view',
      'customers.view',
      'customers.create',
      'customers.update',
      'customers.delete',
      'suppliers.view',
      'suppliers.create',
      'suppliers.update',
      'suppliers.delete',
      'categories.view',
      'categories.create',
      'categories.update',
      'categories.delete',
      'brands.view',
      'brands.create',
      'brands.update',
      'brands.delete',
      'units.view',
      'units.create',
      'units.update',
      'units.delete',
      'products.view',
      'products.create',
      'products.update',
      'products.delete',
      'taxes.view',
      'settings.view',
      'audit.view',
      'reports.view',
    ],
  },
  {
    code: 'CASHIER',
    name: 'Cashier',
    description: 'Handles sales and customers',
    permissionCodes: [
      'stores.view',
      'customers.view',
      'customers.create',
      'products.view',
      'categories.view',
      'brands.view',
      'units.view',
      'taxes.view',
      'settings.view',
      'reports.view',
    ],
  },
  {
    code: 'STOCK_KEEPER',
    name: 'Stock Keeper',
    description: 'Manages products and stock data',
    permissionCodes: [
      'stores.view',
      'products.view',
      'products.create',
      'products.update',
      'categories.view',
      'brands.view',
      'units.view',
      'suppliers.view',
      'taxes.view',
      'reports.view',
    ],
  },
];

const units = [
  { code: 'PCS', name: 'Piece', abbreviation: 'pcs', description: 'A single item' },
  { code: 'BOX', name: 'Box', abbreviation: 'box', description: 'A box of items' },
  { code: 'KG', name: 'Kilogram', abbreviation: 'kg', description: 'Weight in kilograms' },
  { code: 'G', name: 'Gram', abbreviation: 'g', description: 'Weight in grams' },
  { code: 'L', name: 'Liter', abbreviation: 'L', description: 'Volume in liters' },
  { code: 'M', name: 'Meter', abbreviation: 'm', description: 'Length in meters' },
  { code: 'PACK', name: 'Pack', abbreviation: 'pack', description: 'A pack of items' },
];

async function main(): Promise<void> {
  for (const permission of permissions) {
    await prisma.permission.upsert({
      where: { code: permission.code },
      update: {
        name: permission.name,
        module: permission.module,
        description: permission.description,
      },
      create: permission,
    });
  }

  const permissionIdByCode = new Map(
    (
      await prisma.permission.findMany({
        where: { code: { in: allPermissionCodes } },
        select: { id: true, code: true },
      })
    ).map((permission) => [permission.code, permission.id]),
  );

  const roleIdByCode = new Map<string, string>();

  for (const role of roles) {
    const stored = await prisma.role.upsert({
      where: { code: role.code },
      update: { name: role.name, description: role.description, isSystem: true },
      create: {
        code: role.code,
        name: role.name,
        description: role.description,
        isSystem: true,
      },
      select: { id: true, code: true },
    });

    roleIdByCode.set(stored.code, stored.id);

    const codes = role.permissionCodes === 'ALL' ? allPermissionCodes : role.permissionCodes;
    const permissionIds = codes
      .map((code) => permissionIdByCode.get(code))
      .filter((id): id is string => Boolean(id));

    await prisma.rolePermission.deleteMany({ where: { roleId: stored.id } });

    if (permissionIds.length > 0) {
      await prisma.rolePermission.createMany({
        data: permissionIds.map((permissionId) => ({ roleId: stored.id, permissionId })),
      });
    }
  }

  const passwordHash = await hashPassword(seedPassword);

  const admin = await prisma.user.upsert({
    where: { email: adminEmail },
    update: {
      name: adminName,
      username: adminUsername,
      passwordHash,
      isActive: true,
    },
    create: {
      email: adminEmail,
      username: adminUsername,
      name: adminName,
      passwordHash,
      isActive: true,
    },
    select: { id: true, email: true, username: true },
  });

  const superAdminRoleId = roleIdByCode.get('SUPER_ADMIN');

  if (!superAdminRoleId) {
    throw new Error('SUPER_ADMIN role was not seeded');
  }

  await prisma.userRole.deleteMany({ where: { userId: admin.id } });
  await prisma.userRole.create({
    data: { userId: admin.id, roleId: superAdminRoleId },
  });

  const store = await prisma.store.upsert({
    where: { code: storeCode },
    update: { name: storeName, isActive: true },
    create: {
      code: storeCode,
      name: storeName,
      description: 'Default store created by the seed script',
      isActive: true,
    },
    select: { id: true, code: true, name: true },
  });

  await prisma.userStore.upsert({
    where: { userId_storeId: { userId: admin.id, storeId: store.id } },
    update: {},
    create: { userId: admin.id, storeId: store.id },
  });

  await prisma.user.update({
    where: { id: admin.id },
    data: { defaultStoreId: store.id },
  });

  for (const unit of units) {
    await prisma.unit.upsert({
      where: { code: unit.code },
      update: { name: unit.name, abbreviation: unit.abbreviation, description: unit.description },
      create: unit,
    });
  }

  for (const [key, value] of Object.entries(DEFAULT_SETTINGS)) {
    await prisma.globalSetting.upsert({
      where: { key },
      update: {},
      create: { key, value: value as Prisma.InputJsonValue },
      select: { key: true },
    });
  }

  console.log(`Seed complete.`);
  console.log(`  Admin: ${admin.email} (username: ${admin.username})`);
  console.log(`  Store: ${store.name} (${store.code})`);
  console.log(`  Roles: ${roles.map((role) => role.code).join(', ')}`);
  console.log(`  Permissions: ${permissions.length}`);
  console.log(`  Units: ${units.map((unit) => unit.code).join(', ')}`);
  console.log(`  Global settings: ${Object.keys(DEFAULT_SETTINGS).length}`);
}

main()
  .catch((error: unknown) => {
    console.error('Database seed failed:', error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
