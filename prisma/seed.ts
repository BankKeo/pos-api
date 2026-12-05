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
  {
    code: 'reports.profit.view',
    name: 'View profit reports',
    module: 'REPORTS',
    description: 'View profit, cost of goods and financial summaries',
  },
  {
    code: 'expenses.view',
    name: 'View expenses',
    module: 'EXPENSES',
    description: 'List and view expenses and expense categories',
  },
  {
    code: 'expenses.create',
    name: 'Create expenses',
    module: 'EXPENSES',
    description: 'Create expenses and expense categories',
  },
  {
    code: 'expenses.update',
    name: 'Update expenses',
    module: 'EXPENSES',
    description: 'Update expenses and expense categories',
  },
  {
    code: 'expenses.delete',
    name: 'Delete expenses',
    module: 'EXPENSES',
    description: 'Delete expenses and expense categories',
  },
  {
    code: 'warehouses.view',
    name: 'View warehouses',
    module: 'WAREHOUSES',
    description: 'List and view warehouses',
  },
  {
    code: 'warehouses.create',
    name: 'Create warehouses',
    module: 'WAREHOUSES',
    description: 'Create warehouses',
  },
  {
    code: 'warehouses.update',
    name: 'Update warehouses',
    module: 'WAREHOUSES',
    description: 'Update, activate and deactivate warehouses',
  },
  {
    code: 'warehouses.delete',
    name: 'Delete warehouses',
    module: 'WAREHOUSES',
    description: 'Delete unused warehouses',
  },
  {
    code: 'inventory.view',
    name: 'View inventory',
    module: 'INVENTORY',
    description: 'View stock balances and adjustments',
  },
  {
    code: 'inventory.adjust',
    name: 'Adjust inventory',
    module: 'INVENTORY',
    description: 'Create and update stock adjustments',
  },
  {
    code: 'inventory.approve',
    name: 'Approve inventory operations',
    module: 'INVENTORY',
    description: 'Approve adjustments, transfers and stock counts',
  },
  {
    code: 'inventory.transfer',
    name: 'Transfer inventory',
    module: 'INVENTORY',
    description: 'Create, complete and cancel stock transfers',
  },
  {
    code: 'inventory.count',
    name: 'Count inventory',
    module: 'INVENTORY',
    description: 'Create, update and cancel stock counts',
  },
  {
    code: 'stock_movements.view',
    name: 'View stock movements',
    module: 'STOCK_MOVEMENTS',
    description: 'View the stock movement history',
  },
  {
    code: 'purchase_orders.view',
    name: 'View purchase orders',
    module: 'PURCHASE_ORDERS',
    description: 'List and view purchase orders',
  },
  {
    code: 'purchase_orders.create',
    name: 'Create purchase orders',
    module: 'PURCHASE_ORDERS',
    description: 'Create purchase orders',
  },
  {
    code: 'purchase_orders.update',
    name: 'Update purchase orders',
    module: 'PURCHASE_ORDERS',
    description: 'Update draft purchase orders',
  },
  {
    code: 'purchase_orders.approve',
    name: 'Approve purchase orders',
    module: 'PURCHASE_ORDERS',
    description: 'Approve purchase orders',
  },
  {
    code: 'purchase_orders.cancel',
    name: 'Cancel purchase orders',
    module: 'PURCHASE_ORDERS',
    description: 'Cancel purchase orders',
  },
  {
    code: 'goods_receipts.view',
    name: 'View goods receipts',
    module: 'GOODS_RECEIPTS',
    description: 'List and view goods receipts',
  },
  {
    code: 'goods_receipts.create',
    name: 'Create goods receipts',
    module: 'GOODS_RECEIPTS',
    description: 'Create goods receipts against purchase orders',
  },
  {
    code: 'goods_receipts.complete',
    name: 'Complete goods receipts',
    module: 'GOODS_RECEIPTS',
    description: 'Complete goods receipts and receive stock',
  },
  {
    code: 'stock_transfers.view',
    name: 'View stock transfers',
    module: 'STOCK_TRANSFERS',
    description: 'List and view stock transfers',
  },
  {
    code: 'stock_counts.view',
    name: 'View stock counts',
    module: 'STOCK_COUNTS',
    description: 'List and view stock counts',
  },
  {
    code: 'registers.view',
    name: 'View registers',
    module: 'REGISTERS',
    description: 'List and view POS registers',
  },
  {
    code: 'registers.create',
    name: 'Create registers',
    module: 'REGISTERS',
    description: 'Create POS registers',
  },
  {
    code: 'registers.update',
    name: 'Update registers',
    module: 'REGISTERS',
    description: 'Update, activate and deactivate registers',
  },
  {
    code: 'registers.delete',
    name: 'Delete registers',
    module: 'REGISTERS',
    description: 'Delete unused registers',
  },
  {
    code: 'shifts.view',
    name: 'View shifts',
    module: 'SHIFTS',
    description: 'List and view cashier shifts',
  },
  {
    code: 'shifts.open',
    name: 'Open shifts',
    module: 'SHIFTS',
    description: 'Open a cashier shift',
  },
  {
    code: 'shifts.close',
    name: 'Close shifts',
    module: 'SHIFTS',
    description: 'Close a cashier shift',
  },
  {
    code: 'shifts.manage',
    name: 'Manage shifts',
    module: 'SHIFTS',
    description: 'Manage shifts belonging to other cashiers',
  },
  {
    code: 'sales.view',
    name: 'View sales',
    module: 'SALES',
    description: 'List and view sales',
  },
  {
    code: 'sales.view_all',
    name: 'View all sales and held sales',
    module: 'SALES',
    description: 'View sales and held sales belonging to other cashiers',
  },
  {
    code: 'sales.create',
    name: 'Create sales',
    module: 'SALES',
    description: 'Create sales and held sales',
  },
  {
    code: 'sales.complete',
    name: 'Complete sales',
    module: 'SALES',
    description: 'Complete a POS sale and take payment',
  },
  {
    code: 'sales.void',
    name: 'Void sales',
    module: 'SALES',
    description: 'Void completed sales',
  },
  {
    code: 'payments.view',
    name: 'View payments',
    module: 'PAYMENTS',
    description: 'List and view payments',
  },
  {
    code: 'payments.process',
    name: 'Process payments',
    module: 'PAYMENTS',
    description: 'Process payments during checkout',
  },
  {
    code: 'payments.refund',
    name: 'Refund payments',
    module: 'PAYMENTS',
    description: 'Refund payments',
  },
  {
    code: 'discounts.view',
    name: 'View discounts',
    module: 'DISCOUNTS',
    description: 'List and view discounts',
  },
  {
    code: 'discounts.create',
    name: 'Create discounts',
    module: 'DISCOUNTS',
    description: 'Create discounts',
  },
  {
    code: 'discounts.update',
    name: 'Update discounts',
    module: 'DISCOUNTS',
    description: 'Update, activate and deactivate discounts',
  },
  {
    code: 'discounts.apply',
    name: 'Apply discounts',
    module: 'DISCOUNTS',
    description: 'Apply discount codes and manual discounts to sales',
  },
  {
    code: 'discounts.approve',
    name: 'Approve discounts',
    module: 'DISCOUNTS',
    description: 'Approve manual discounts',
  },
  {
    code: 'refunds.view',
    name: 'View refunds',
    module: 'REFUNDS',
    description: 'List and view refunds',
  },
  {
    code: 'refunds.create',
    name: 'Create refunds',
    module: 'REFUNDS',
    description: 'Create refund drafts',
  },
  {
    code: 'refunds.approve',
    name: 'Approve refunds',
    module: 'REFUNDS',
    description: 'Complete refunds and restore stock',
  },
  {
    code: 'cash_transactions.view',
    name: 'View cash transactions',
    module: 'CASH_TRANSACTIONS',
    description: 'List and view cash in/out transactions',
  },
  {
    code: 'cash_transactions.create',
    name: 'Create cash transactions',
    module: 'CASH_TRANSACTIONS',
    description: 'Record cash in and cash out',
  },
  {
    code: 'receipts.view',
    name: 'View receipts',
    module: 'RECEIPTS',
    description: 'Retrieve sale receipts',
  },
  {
    code: 'receipts.reprint',
    name: 'Reprint receipts',
    module: 'RECEIPTS',
    description: 'Reprint existing receipts',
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
      'reports.profit.view',
      'expenses.view',
      'expenses.create',
      'expenses.update',
      'expenses.delete',
      'warehouses.view',
      'warehouses.create',
      'warehouses.update',
      'warehouses.delete',
      'inventory.view',
      'inventory.adjust',
      'inventory.approve',
      'inventory.transfer',
      'inventory.count',
      'stock_movements.view',
      'purchase_orders.view',
      'purchase_orders.create',
      'purchase_orders.update',
      'purchase_orders.approve',
      'purchase_orders.cancel',
      'goods_receipts.view',
      'goods_receipts.create',
      'goods_receipts.complete',
      'stock_transfers.view',
      'stock_counts.view',
      'registers.view',
      'registers.create',
      'registers.update',
      'registers.delete',
      'shifts.view',
      'shifts.open',
      'shifts.close',
      'shifts.manage',
      'sales.view',
      'sales.view_all',
      'sales.create',
      'sales.complete',
      'sales.void',
      'payments.view',
      'payments.process',
      'payments.refund',
      'discounts.view',
      'discounts.create',
      'discounts.update',
      'discounts.apply',
      'discounts.approve',
      'refunds.view',
      'refunds.create',
      'refunds.approve',
      'cash_transactions.view',
      'cash_transactions.create',
      'receipts.view',
      'receipts.reprint',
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
      'warehouses.view',
      'inventory.view',
      'registers.view',
      'shifts.view',
      'shifts.open',
      'shifts.close',
      'sales.view',
      'sales.create',
      'sales.complete',
      'payments.view',
      'payments.process',
      'discounts.view',
      'discounts.apply',
      'refunds.view',
      'refunds.create',
      'cash_transactions.view',
      'cash_transactions.create',
      'receipts.view',
      'receipts.reprint',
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
      'warehouses.view',
      'inventory.view',
      'inventory.adjust',
      'inventory.transfer',
      'inventory.count',
      'stock_movements.view',
      'purchase_orders.view',
      'purchase_orders.create',
      'purchase_orders.update',
      'goods_receipts.view',
      'goods_receipts.create',
      'goods_receipts.complete',
      'stock_transfers.view',
      'stock_counts.view',
      'registers.view',
      'shifts.view',
      'sales.view',
      'payments.view',
      'receipts.view',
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
