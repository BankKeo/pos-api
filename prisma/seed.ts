import { PrismaPg } from '@prisma/adapter-pg';
import dotenv from 'dotenv';

import { DEFAULT_SETTINGS } from '../src/modules/settings/setting.keys.js';
import type { Prisma } from '../src/generated/prisma/client.js';
import { PrismaClient } from '../src/generated/prisma/client.js';
import { hashPassword } from '../src/utils/password.js';
import {
  brands,
  categories,
  customers,
  demoUsers,
  discounts,
  expenseCategories,
  expenses as expenseSeeds,
  products,
  suppliers,
  taxes,
} from './seed-data.js';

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

interface SeedProduct {
  id: string;
  sku: string;
  name: string;
  barcode: string | null;
  costPrice: number;
  sellingPrice: number;
  taxRate: number;
  taxId: string | null;
  categoryCode: string;
  isTrackInventory: boolean;
}

interface SeededSaleItem {
  id: string;
  productId: string;
  quantity: number;
  unitPrice: number;
  lineTotal: number;
}

interface SeededSale {
  id: string;
  saleNumber: string;
  storeId: string;
  shiftId: string;
  cashierId: string;
  paymentMethod: 'CASH' | 'CARD' | 'QR_PAYMENT';
  soldAt: Date;
  items: SeededSaleItem[];
}

function round2(value: number): number {
  return Math.round(value * 100) / 100;
}

function money(value: number): string {
  return round2(value).toFixed(2);
}

function dateKey(date: Date): string {
  return date.toISOString().slice(0, 10).replaceAll('-', '');
}

function createRandom(seed: number): () => number {
  let state = seed;

  return () => {
    state |= 0;
    state = (state + 0x6d2b79f5) | 0;
    let value = Math.imul(state ^ (state >>> 15), 1 | state);
    value = (value + Math.imul(value ^ (value >>> 7), 61 | value)) ^ value;
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  };
}

function pickOne<T>(random: () => number, items: readonly T[]): T {
  const item = items[Math.floor(random() * items.length)];

  if (item === undefined) {
    throw new Error('Cannot pick a value from an empty list');
  }

  return item;
}

function pickDistinct<T extends { id: string }>(
  random: () => number,
  items: readonly T[],
  count: number,
): T[] {
  const selected: T[] = [];
  const used = new Set<string>();
  let attempts = 0;

  while (selected.length < count && attempts < count * 20) {
    const candidate = pickOne(random, items);

    if (!used.has(candidate.id)) {
      used.add(candidate.id);
      selected.push(candidate);
    }

    attempts += 1;
  }

  return selected;
}

async function seedCoffeeShopData(input: {
  storeId: string;
  storeName: string;
  roleIdByCode: Map<string, string>;
  passwordHash: string;
}): Promise<void> {
  const { storeId, storeName, roleIdByCode, passwordHash } = input;

  // ---------------------------------------------------------------- master data
  const taxIdByCode = new Map<string, string>();

  for (const tax of taxes) {
    const stored = await prisma.tax.upsert({
      where: { code: tax.code },
      update: {
        name: tax.name,
        rate: tax.rate,
        type: tax.type,
        description: tax.description,
        isInclusive: tax.isInclusive ?? false,
        isActive: true,
      },
      create: {
        name: tax.name,
        code: tax.code,
        rate: tax.rate,
        type: tax.type,
        description: tax.description,
        isInclusive: tax.isInclusive ?? false,
        isActive: true,
      },
      select: { id: true, code: true },
    });

    taxIdByCode.set(stored.code, stored.id);
  }

  const brandIdByCode = new Map<string, string>();

  for (const brand of brands) {
    const stored = await prisma.brand.upsert({
      where: { code: brand.code },
      update: { name: brand.name, description: brand.description, isActive: true },
      create: { name: brand.name, code: brand.code, description: brand.description },
      select: { id: true, code: true },
    });

    brandIdByCode.set(stored.code, stored.id);
  }

  const categoryIdByCode = new Map<string, string>();

  for (const category of categories) {
    const parentId = category.parentCode
      ? (categoryIdByCode.get(category.parentCode) ?? null)
      : null;

    if (category.parentCode && !parentId) {
      throw new Error(
        `Category parent ${category.parentCode} was not seeded before ${category.code}`,
      );
    }

    const stored = await prisma.category.upsert({
      where: { code: category.code },
      update: {
        name: category.name,
        description: category.description,
        parentId,
        isActive: true,
      },
      create: {
        name: category.name,
        code: category.code,
        description: category.description,
        parentId,
      },
      select: { id: true, code: true },
    });

    categoryIdByCode.set(stored.code, stored.id);
  }

  const unitIdByCode = new Map(
    (
      await prisma.unit.findMany({
        where: { code: { in: ['PCS', 'BOX', 'KG', 'G', 'L', 'PACK'] } },
        select: { id: true, code: true },
      })
    ).map((unit) => [unit.code, unit.id]),
  );

  const taxRateByCode = new Map(taxes.map((tax) => [tax.code, Number(tax.rate)]));
  const productRecords: SeedProduct[] = [];

  for (const product of products) {
    const categoryId = categoryIdByCode.get(product.categoryCode);
    const unitId = unitIdByCode.get(product.unitCode);

    if (!categoryId) {
      throw new Error(`Unknown category ${product.categoryCode} for product ${product.sku}`);
    }

    if (!unitId) {
      throw new Error(`Unknown unit ${product.unitCode} for product ${product.sku}`);
    }

    const brandId = product.brandCode ? (brandIdByCode.get(product.brandCode) ?? null) : null;
    const taxId = product.taxCode ? (taxIdByCode.get(product.taxCode) ?? null) : null;

    const stored = await prisma.product.upsert({
      where: { sku: product.sku },
      update: {
        name: product.name,
        barcode: product.barcode,
        description: product.description,
        categoryId,
        brandId,
        unitId,
        taxId,
        costPrice: product.costPrice,
        sellingPrice: product.sellingPrice,
        isTrackInventory: product.isTrackInventory ?? true,
        isActive: true,
      },
      create: {
        name: product.name,
        sku: product.sku,
        barcode: product.barcode,
        description: product.description,
        categoryId,
        brandId,
        unitId,
        taxId,
        costPrice: product.costPrice,
        sellingPrice: product.sellingPrice,
        isTrackInventory: product.isTrackInventory ?? true,
      },
      select: { id: true, sku: true },
    });

    productRecords.push({
      id: stored.id,
      sku: product.sku,
      name: product.name,
      barcode: product.barcode ?? null,
      costPrice: Number(product.costPrice),
      sellingPrice: Number(product.sellingPrice),
      taxRate: product.taxCode ? (taxRateByCode.get(product.taxCode) ?? 0) : 0,
      taxId,
      categoryCode: product.categoryCode,
      isTrackInventory: product.isTrackInventory ?? true,
    });
  }

  const productBySku = new Map(productRecords.map((product) => [product.sku, product]));

  await prisma.store.update({
    where: { id: storeId },
    data: {
      description: 'Neighbourhood specialty coffee shop, bakery and retail bean bar',
      phone: '+1 (415) 555-0142',
      email: 'hello@beanandbrew.local',
      address: '214 Market Street',
      city: 'San Francisco',
      country: 'United States',
    },
  });

  const mainWarehouse = await prisma.warehouse.upsert({
    where: { storeId_code: { storeId, code: 'MAIN' } },
    update: {
      name: 'Main Store Inventory',
      description: 'Front counter, pastry case and back bar',
      isDefault: true,
      isActive: true,
    },
    create: {
      storeId,
      name: 'Main Store Inventory',
      code: 'MAIN',
      description: 'Front counter, pastry case and back bar',
      isDefault: true,
      isActive: true,
    },
    select: { id: true, code: true },
  });

  const backWarehouse = await prisma.warehouse.upsert({
    where: { storeId_code: { storeId, code: 'BACK' } },
    update: {
      name: 'Back Storage',
      description: 'Dry storage and overstock room',
      isDefault: false,
      isActive: true,
    },
    create: {
      storeId,
      name: 'Back Storage',
      code: 'BACK',
      description: 'Dry storage and overstock room',
      isDefault: false,
      isActive: true,
    },
    select: { id: true, code: true },
  });

  const registerFront = await prisma.register.upsert({
    where: { storeId_code: { storeId, code: 'POS-01' } },
    update: { name: 'Front Counter', description: 'Main counter register', isActive: true },
    create: {
      storeId,
      name: 'Front Counter',
      code: 'POS-01',
      description: 'Main counter register',
    },
    select: { id: true, code: true },
  });

  const registerPatio = await prisma.register.upsert({
    where: { storeId_code: { storeId, code: 'POS-02' } },
    update: {
      name: 'Patio Register',
      description: 'Outdoor and mobile order register',
      isActive: true,
    },
    create: {
      storeId,
      name: 'Patio Register',
      code: 'POS-02',
      description: 'Outdoor and mobile order register',
    },
    select: { id: true, code: true },
  });

  for (const customer of customers) {
    await prisma.customer.upsert({
      where: { code: customer.code },
      update: {
        name: customer.name,
        phone: customer.phone,
        email: customer.email,
        address: customer.address,
        city: customer.city,
        country: customer.country,
        notes: customer.notes,
        isWalkIn: customer.isWalkIn ?? false,
        isActive: true,
      },
      create: {
        code: customer.code,
        name: customer.name,
        phone: customer.phone,
        email: customer.email,
        address: customer.address,
        city: customer.city,
        country: customer.country,
        notes: customer.notes,
        isWalkIn: customer.isWalkIn ?? false,
      },
    });
  }

  const supplierIdByCode = new Map<string, string>();

  for (const supplier of suppliers) {
    const stored = await prisma.supplier.upsert({
      where: { code: supplier.code },
      update: {
        name: supplier.name,
        contactPerson: supplier.contactPerson,
        phone: supplier.phone,
        email: supplier.email,
        address: supplier.address,
        city: supplier.city,
        country: supplier.country,
        notes: supplier.notes,
        isActive: true,
      },
      create: supplier,
      select: { id: true, code: true },
    });

    supplierIdByCode.set(stored.code, stored.id);
  }

  for (const discount of discounts) {
    await prisma.discount.upsert({
      where: { code: discount.code },
      update: {
        name: discount.name,
        type: discount.type,
        value: discount.value,
        minPurchaseAmount: discount.minPurchaseAmount,
        maxDiscountAmount: discount.maxDiscountAmount ?? null,
        isActive: true,
      },
      create: {
        name: discount.name,
        code: discount.code,
        type: discount.type,
        value: discount.value,
        minPurchaseAmount: discount.minPurchaseAmount,
        maxDiscountAmount: discount.maxDiscountAmount ?? null,
      },
    });
  }

  const expenseCategoryIdByCode = new Map<string, string>();

  for (const category of expenseCategories) {
    const stored = await prisma.expenseCategory.upsert({
      where: { code: category.code },
      update: { name: category.name, description: category.description, isActive: true },
      create: { name: category.name, code: category.code, description: category.description },
      select: { id: true, code: true },
    });

    expenseCategoryIdByCode.set(stored.code, stored.id);
  }

  // --------------------------------------------------------------------- staff
  const tokenizedPassword = passwordHash;
  const userIdByEmail = new Map<string, string>();

  for (const user of demoUsers) {
    const roleId = roleIdByCode.get(user.roleCode);

    if (!roleId) {
      throw new Error(`Role ${user.roleCode} was not seeded`);
    }

    const stored = await prisma.user.upsert({
      where: { email: user.email },
      update: {
        name: user.name,
        username: user.username,
        passwordHash: tokenizedPassword,
        phone: user.phone,
        isActive: true,
        defaultStoreId: storeId,
      },
      create: {
        email: user.email,
        username: user.username,
        name: user.name,
        passwordHash: tokenizedPassword,
        phone: user.phone,
        defaultStoreId: storeId,
      },
      select: { id: true, email: true },
    });

    userIdByEmail.set(stored.email, stored.id);

    await prisma.userStore.upsert({
      where: { userId_storeId: { userId: stored.id, storeId } },
      update: {},
      create: { userId: stored.id, storeId },
    });

    await prisma.userRole.deleteMany({ where: { userId: stored.id } });
    await prisma.userRole.create({ data: { userId: stored.id, roleId } });
  }

  const managerId = userIdByEmail.get('manager@beanandbrew.local');
  const cashierId = userIdByEmail.get('cashier@beanandbrew.local');
  const cashier2Id = userIdByEmail.get('cashier2@beanandbrew.local');
  const baristaId = userIdByEmail.get('barista@beanandbrew.local');
  const stockKeeperId = userIdByEmail.get('stock@beanandbrew.local');

  if (!managerId || !cashierId || !cashier2Id || !baristaId || !stockKeeperId) {
    throw new Error('Demo staff users were not seeded');
  }

  // ----------------------------------------------------------------- inventory
  const openingStockDefaults: Record<string, { main: number; back: number }> = {
    ESPRESSO_DRINKS: { main: 600, back: 200 },
    BREWED_COFFEE: { main: 400, back: 200 },
    ICED_COFFEE: { main: 400, back: 200 },
    HOT_TEA: { main: 300, back: 120 },
    ICED_TEA: { main: 300, back: 120 },
    BAKERY: { main: 120, back: 48 },
    FOOD: { main: 60, back: 24 },
    RETAIL_BEANS: { main: 36, back: 24 },
    MERCHANDISE: { main: 30, back: 12 },
  };

  const stockByKey = new Map<string, number>();
  const stockKey = (warehouseId: string, productId: string) => `${warehouseId}:${productId}`;
  const fifteenDaysAgo = new Date(Date.now() - 15 * 24 * 60 * 60 * 1000);
  const warehouseList = [mainWarehouse, backWarehouse];

  for (const product of productRecords) {
    const defaults = openingStockDefaults[product.categoryCode] ?? { main: 50, back: 20 };

    for (const warehouse of warehouseList) {
      const quantity = warehouse.code === 'MAIN' ? (defaults.main ?? 50) : (defaults.back ?? 20);

      const stock = await prisma.stock.upsert({
        where: {
          warehouseId_productId: { warehouseId: warehouse.id, productId: product.id },
        },
        update: {},
        create: { warehouseId: warehouse.id, productId: product.id, quantity },
        select: { quantity: true },
      });

      const currentQuantity = Number(stock.quantity);
      stockByKey.set(stockKey(warehouse.id, product.id), currentQuantity);

      const existingOpening = await prisma.stockMovement.findFirst({
        where: {
          referenceType: 'SEED_OPENING',
          referenceId: warehouse.code,
          productId: product.id,
          type: 'OPENING_STOCK',
        },
        select: { id: true },
      });

      if (!existingOpening) {
        await prisma.stockMovement.create({
          data: {
            warehouseId: warehouse.id,
            productId: product.id,
            type: 'OPENING_STOCK',
            quantity: currentQuantity,
            beforeQuantity: 0,
            afterQuantity: currentQuantity,
            referenceType: 'SEED_OPENING',
            referenceId: warehouse.code,
            note: 'Opening stock count entered by the stock keeper',
            createdBy: stockKeeperId,
            createdAt: fifteenDaysAgo,
          },
        });
      }
    }
  }

  const applyStock = async (movement: {
    warehouseId: string;
    productId: string;
    delta: number;
    type:
      | 'PURCHASE'
      | 'SALE'
      | 'SALE_RETURN'
      | 'TRANSFER_IN'
      | 'TRANSFER_OUT'
      | 'ADJUSTMENT_IN'
      | 'ADJUSTMENT_OUT';
    referenceType: string;
    referenceId: string;
    note?: string;
    createdBy: string;
    at: Date;
  }): Promise<void> => {
    const key = stockKey(movement.warehouseId, movement.productId);
    const before = stockByKey.get(key) ?? 0;
    const after = before + movement.delta;

    if (after < 0) {
      throw new Error(`Stock for ${movement.productId} would go negative during seeding`);
    }

    await prisma.stock.update({
      where: {
        warehouseId_productId: {
          warehouseId: movement.warehouseId,
          productId: movement.productId,
        },
      },
      data: { quantity: after },
    });

    await prisma.stockMovement.create({
      data: {
        warehouseId: movement.warehouseId,
        productId: movement.productId,
        type: movement.type,
        quantity: movement.delta,
        beforeQuantity: before,
        afterQuantity: after,
        referenceType: movement.referenceType,
        referenceId: movement.referenceId,
        note: movement.note,
        createdBy: movement.createdBy,
        createdAt: movement.at,
      },
    });

    stockByKey.set(key, after);
  };

  // -------------------------------------------------- purchase order + receipt
  const purchaseOrderNumber = 'PO-SEED-0001';
  const existingPurchaseOrder = await prisma.purchaseOrder.findUnique({
    where: { orderNumber: purchaseOrderNumber },
    select: { id: true },
  });

  if (!existingPurchaseOrder) {
    const receivedAt = new Date(Date.now() - 12 * 24 * 60 * 60 * 1000);
    const beanOrders = [
      { sku: 'RTL-001', quantity: 24 },
      { sku: 'RTL-002', quantity: 24 },
      { sku: 'RTL-003', quantity: 24 },
    ];

    const orderLines = beanOrders.map((line) => {
      const product = productBySku.get(line.sku);

      if (!product) {
        throw new Error(`Missing product ${line.sku} for purchase order`);
      }

      const lineTotal = round2(line.quantity * product.costPrice);

      return { product, quantity: line.quantity, unitCost: product.costPrice, lineTotal };
    });

    const subtotal = round2(orderLines.reduce((total, line) => total + line.lineTotal, 0));
    const taxAmount = round2(subtotal * 0.0825);

    const purchaseOrder = await prisma.purchaseOrder.create({
      data: {
        orderNumber: purchaseOrderNumber,
        storeId,
        supplierId: supplierIdByCode.get('SUP-0001') as string,
        warehouseId: backWarehouse.id,
        orderDate: receivedAt,
        expectedDate: new Date(receivedAt.getTime() + 2 * 24 * 60 * 60 * 1000),
        status: 'RECEIVED',
        subtotal,
        discountAmount: 0,
        taxAmount,
        totalAmount: round2(subtotal + taxAmount),
        note: 'Weekly whole bean restock',
        createdBy: stockKeeperId,
        approvedBy: managerId,
        items: {
          create: orderLines.map((line) => ({
            productId: line.product.id,
            quantity: line.quantity,
            receivedQuantity: line.quantity,
            unitCost: line.unitCost,
            discountAmount: 0,
            taxAmount: 0,
            totalAmount: line.lineTotal,
          })),
        },
      },
      select: { id: true },
    });

    const receipt = await prisma.goodsReceipt.create({
      data: {
        receiptNumber: 'GR-SEED-0001',
        purchaseOrderId: purchaseOrder.id,
        warehouseId: backWarehouse.id,
        supplierId: supplierIdByCode.get('SUP-0001') as string,
        receiptDate: receivedAt,
        status: 'COMPLETED',
        note: 'All bags received in good condition',
        receivedBy: stockKeeperId,
        items: {
          create: orderLines.map((line) => ({
            productId: line.product.id,
            orderedQuantity: line.quantity,
            receivedQuantity: line.quantity,
            unitCost: line.unitCost,
          })),
        },
      },
      select: { id: true },
    });

    for (const line of orderLines) {
      await applyStock({
        warehouseId: backWarehouse.id,
        productId: line.product.id,
        delta: line.quantity,
        type: 'PURCHASE',
        referenceType: 'GOODS_RECEIPT',
        referenceId: receipt.id,
        note: 'Received against PO-SEED-0001',
        createdBy: stockKeeperId,
        at: receivedAt,
      });
    }
  }

  // ------------------------------------------------------------ stock transfer
  const transferNumber = 'TRF-SEED-0001';
  const existingTransfer = await prisma.stockTransfer.findUnique({
    where: { transferNumber },
    select: { id: true },
  });

  if (!existingTransfer) {
    const transferredAt = new Date(Date.now() - 9 * 24 * 60 * 60 * 1000);
    const transferLines = ['RTL-001', 'RTL-002', 'RTL-003'].map((sku) => {
      const product = productBySku.get(sku);

      if (!product) {
        throw new Error(`Missing product ${sku} for stock transfer`);
      }

      return { product, quantity: 6 };
    });

    const transfer = await prisma.stockTransfer.create({
      data: {
        transferNumber,
        fromWarehouseId: backWarehouse.id,
        toWarehouseId: mainWarehouse.id,
        status: 'COMPLETED',
        transferDate: transferredAt,
        note: 'Restock retail shelf from back storage',
        createdBy: stockKeeperId,
        approvedBy: managerId,
        items: {
          create: transferLines.map((line) => ({
            productId: line.product.id,
            quantity: line.quantity,
          })),
        },
      },
      select: { id: true },
    });

    for (const line of transferLines) {
      await applyStock({
        warehouseId: backWarehouse.id,
        productId: line.product.id,
        delta: -line.quantity,
        type: 'TRANSFER_OUT',
        referenceType: 'STOCK_TRANSFER',
        referenceId: transfer.id,
        note: 'Transfer to main store',
        createdBy: stockKeeperId,
        at: transferredAt,
      });

      await applyStock({
        warehouseId: mainWarehouse.id,
        productId: line.product.id,
        delta: line.quantity,
        type: 'TRANSFER_IN',
        referenceType: 'STOCK_TRANSFER',
        referenceId: transfer.id,
        note: 'Transfer from back storage',
        createdBy: stockKeeperId,
        at: transferredAt,
      });
    }
  }

  // --------------------------------------------------------- stock adjustment
  const adjustmentNumber = 'ADJ-SEED-0001';
  const existingAdjustment = await prisma.stockAdjustment.findUnique({
    where: { adjustmentNumber },
    select: { id: true },
  });

  if (!existingAdjustment) {
    const adjustedAt = new Date(Date.now() - 6 * 24 * 60 * 60 * 1000);
    const adjustmentProducts = ['ESP-004', 'BAK-001', 'FOD-002'].map((sku) => {
      const product = productBySku.get(sku);

      if (!product) {
        throw new Error(`Missing product ${sku} for stock adjustment`);
      }

      return product;
    });

    const adjustmentItems = adjustmentProducts.map((product, index) => {
      const systemQuantity = stockByKey.get(stockKey(mainWarehouse.id, product.id)) ?? 0;
      const shrink = index === 0 ? 2 : 1;

      return {
        product,
        systemQuantity,
        countedQuantity: Math.max(0, systemQuantity - shrink),
        difference: -shrink,
        unitCost: product.costPrice,
      };
    });

    const adjustment = await prisma.stockAdjustment.create({
      data: {
        adjustmentNumber,
        warehouseId: mainWarehouse.id,
        reason: 'Damaged during morning rush',
        note: 'Dropped drinks and pastries removed from sellable stock',
        status: 'APPROVED',
        createdBy: stockKeeperId,
        approvedBy: managerId,
        approvedAt: adjustedAt,
        createdAt: adjustedAt,
        items: {
          create: adjustmentItems.map((item) => ({
            productId: item.product.id,
            systemQuantity: item.systemQuantity,
            countedQuantity: item.countedQuantity,
            difference: item.difference,
            unitCost: item.unitCost,
          })),
        },
      },
      select: { id: true },
    });

    for (const item of adjustmentItems) {
      await applyStock({
        warehouseId: mainWarehouse.id,
        productId: item.product.id,
        delta: item.difference,
        type: 'ADJUSTMENT_OUT',
        referenceType: 'STOCK_ADJUSTMENT',
        referenceId: adjustment.id,
        note: 'Damaged during morning rush',
        createdBy: stockKeeperId,
        at: adjustedAt,
      });
    }
  }

  // ----------------------------------------------------------- sales history
  const random = createRandom(20261206);
  const now = new Date();
  const dayStart = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
  const salesWeight: Record<string, number> = {
    ESPRESSO_DRINKS: 5,
    BREWED_COFFEE: 2,
    ICED_COFFEE: 2,
    HOT_TEA: 1,
    ICED_TEA: 1,
    BAKERY: 3,
    FOOD: 1,
    RETAIL_BEANS: 1,
    MERCHANDISE: 0,
  };
  const weightedProducts: SeedProduct[] = [];

  for (const product of productRecords) {
    const weight = salesWeight[product.categoryCode] ?? 1;

    for (let i = 0; i < weight; i += 1) {
      weightedProducts.push(product);
    }
  }

  const walkInCustomer = await prisma.customer.findUnique({
    where: { code: 'CUST-WALKIN' },
    select: { id: true },
  });
  const customerRecords = await prisma.customer.findMany({
    where: { isWalkIn: false, isActive: true },
    select: { id: true },
    orderBy: { code: 'asc' },
  });
  const discountRecords = await prisma.discount.findMany({
    where: { isActive: true },
    select: {
      id: true,
      code: true,
      name: true,
      type: true,
      value: true,
      minPurchaseAmount: true,
      maxDiscountAmount: true,
    },
  });

  const cashiers = [cashierId, cashier2Id, baristaId];
  const registers = [registerFront, registerPatio];
  const seededSales: SeededSale[] = [];
  const dayCount = 14;

  for (let offset = dayCount - 1; offset >= 0; offset -= 1) {
    const day = new Date(dayStart);
    day.setUTCDate(day.getUTCDate() - offset);

    const isToday = offset === 0;
    const key = dateKey(day);
    const register = isToday || offset % 7 === 4 ? (registers[1] ?? registerFront) : registerFront;
    const cashier = cashiers[offset % cashiers.length] ?? cashierId;
    const shiftNumber = `SHIFT-${key}-${register.code}`;

    const openedAt = isToday
      ? new Date(now.getTime() - 3 * 60 * 60 * 1000)
      : new Date(day.getTime() + 8 * 60 * 60 * 1000);
    const closeTarget = isToday
      ? now
      : new Date(day.getTime() + 17 * 60 * 60 * 1000 + Math.floor(random() * 30) * 60 * 1000);

    const existingShift = await prisma.shift.findUnique({
      where: { shiftNumber },
      select: { id: true, status: true, openingCash: true },
    });

    const shift =
      existingShift ??
      (await prisma.shift.create({
        data: {
          shiftNumber,
          storeId,
          registerId: register.id,
          cashierId: cashier,
          openedAt,
          openingCash: '200.00',
          note: isToday ? 'Morning shift' : 'Scheduled store shift',
          createdAt: openedAt,
        },
        select: { id: true, status: true, openingCash: true },
      }));

    const weekday = day.getUTCDay();
    const weekendBoost = weekday === 0 || weekday === 6 ? 4 : 0;
    const saleCount = isToday
      ? 3 + Math.floor(random() * 3)
      : 6 + Math.floor(random() * 5) + weekendBoost;

    let cashReceived = 0;
    let changeTotal = 0;

    for (let index = 0; index < saleCount; index += 1) {
      const saleNumber = `SALE-${key}-${String(index + 1).padStart(3, '0')}`;

      const spanStart = openedAt.getTime() + 15 * 60 * 1000;
      const spanEnd = Math.max(spanStart + 60 * 1000, closeTarget.getTime() - 10 * 60 * 1000);
      const soldAt = new Date(spanStart + random() * (spanEnd - spanStart));

      const itemCount = 1 + Math.floor(random() * 3);
      const chosen = pickDistinct(random, weightedProducts, itemCount);
      const customer =
        random() < 0.55 || !walkInCustomer
          ? walkInCustomer
          : customerRecords.length > 0
            ? pickOne(random, customerRecords)
            : walkInCustomer;

      const lines = chosen.map((product) => {
        const quantity =
          product.categoryCode === 'BAKERY' || product.categoryCode === 'RETAIL_BEANS'
            ? 1 + Math.floor(random() * 2)
            : 1;

        return {
          product,
          quantity,
          lineSubtotal: round2(quantity * product.sellingPrice),
        };
      });

      const subtotal = round2(lines.reduce((total, line) => total + line.lineSubtotal, 0));
      const totalLineNet = subtotal;
      let appliedDiscount: {
        id: string;
        code: string;
        name: string;
      } | null = null;
      let orderDiscountAmount = 0;

      if (random() < 0.14 && discountRecords.length > 0) {
        const candidate = pickOne(random, discountRecords);

        if (subtotal >= Number(candidate.minPurchaseAmount)) {
          const rawDiscount =
            candidate.type === 'PERCENTAGE'
              ? (totalLineNet * Number(candidate.value)) / 100
              : Number(candidate.value);
          const capped =
            candidate.maxDiscountAmount === null
              ? rawDiscount
              : Math.min(rawDiscount, Number(candidate.maxDiscountAmount));

          orderDiscountAmount = round2(Math.min(capped, totalLineNet));
          appliedDiscount = {
            id: candidate.id,
            code: candidate.code,
            name: candidate.name,
          };
        }
      }

      let allocated = 0;
      let subtotalCheck = 0;
      let discountCheck = 0;
      let taxCheck = 0;
      let totalCheck = 0;

      const pricedItems = lines.map((line, lineIndex) => {
        let allocation = 0;

        if (orderDiscountAmount > 0 && totalLineNet > 0) {
          allocation =
            lineIndex === lines.length - 1
              ? round2(orderDiscountAmount - allocated)
              : Math.floor(((orderDiscountAmount * line.lineSubtotal) / totalLineNet) * 100) / 100;

          allocation = Math.min(Math.max(allocation, 0), line.lineSubtotal);
          allocated = round2(allocated + allocation);
        }

        const net = round2(line.lineSubtotal - allocation);
        const taxAmount = round2((net * line.product.taxRate) / 100);
        const lineTotal = round2(net + taxAmount);

        subtotalCheck = round2(subtotalCheck + line.lineSubtotal);
        discountCheck = round2(discountCheck + allocation);
        taxCheck = round2(taxCheck + taxAmount);
        totalCheck = round2(totalCheck + lineTotal);

        return {
          productId: line.product.id,
          productName: line.product.name,
          sku: line.product.sku,
          barcode: line.product.barcode,
          quantity: line.quantity,
          unitPrice: money(line.product.sellingPrice),
          costPrice: money(line.product.costPrice),
          discountAmount: money(allocation),
          taxRate: line.product.taxRate.toFixed(4),
          taxAmount: money(taxAmount),
          lineSubtotal: money(line.lineSubtotal),
          lineTotal: money(lineTotal),
          trackInventory: line.product.isTrackInventory,
          discountId: appliedDiscount?.id ?? null,
          discountCode: appliedDiscount?.code ?? null,
          discountName: appliedDiscount?.name ?? null,
        };
      });

      const paymentRoll = random();
      const paymentMethod: 'CASH' | 'CARD' | 'QR_PAYMENT' =
        paymentRoll < 0.34 ? 'CASH' : paymentRoll < 0.9 ? 'CARD' : 'QR_PAYMENT';

      const tendered =
        paymentMethod === 'CASH' ? Math.ceil(totalCheck / 5) * 5 : round2(totalCheck);
      const change = round2(tendered - totalCheck);

      // The sale plan above consumes the deterministic RNG in a stable order.
      // Checking for an existing sale only here keeps re-runs idempotent.
      const existingSale = await prisma.sale.findUnique({
        where: { saleNumber },
        select: { id: true },
      });

      if (existingSale) {
        continue;
      }

      const sale = await prisma.sale.create({
        data: {
          saleNumber,
          storeId,
          registerId: register.id,
          shiftId: shift.id,
          cashierId: cashier,
          customerId: customer?.id ?? null,
          warehouseId: mainWarehouse.id,
          subtotal: money(subtotalCheck),
          discountAmount: money(discountCheck),
          taxAmount: money(taxCheck),
          totalAmount: money(totalCheck),
          paidAmount: money(tendered),
          changeAmount: money(change),
          status: 'COMPLETED',
          discountId: appliedDiscount?.id ?? null,
          discountCode: appliedDiscount?.code ?? null,
          discountName: appliedDiscount?.name ?? null,
          soldAt,
          createdAt: soldAt,
          items: { create: pricedItems },
          payments: {
            create: {
              paymentNumber: `PAY-${key}-${String(index + 1).padStart(3, '0')}`,
              method: paymentMethod,
              amount: money(tendered),
              status: 'COMPLETED',
              paidAt: soldAt,
              createdAt: soldAt,
            },
          },
        },
        select: {
          id: true,
          saleNumber: true,
          items: {
            select: {
              id: true,
              productId: true,
              quantity: true,
              unitPrice: true,
              lineTotal: true,
            },
          },
        },
      });

      for (const item of pricedItems) {
        if (!item.trackInventory) {
          continue;
        }

        await applyStock({
          warehouseId: mainWarehouse.id,
          productId: item.productId,
          delta: -item.quantity,
          type: 'SALE',
          referenceType: 'SALE',
          referenceId: sale.id,
          createdBy: cashier,
          at: soldAt,
        });
      }

      if (paymentMethod === 'CASH') {
        cashReceived = round2(cashReceived + tendered);
        changeTotal = round2(changeTotal + change);
      }

      seededSales.push({
        id: sale.id,
        saleNumber: sale.saleNumber,
        storeId,
        shiftId: shift.id,
        cashierId: cashier,
        paymentMethod,
        soldAt,
        items: sale.items.map((item) => ({
          id: item.id,
          productId: item.productId,
          quantity: Number(item.quantity),
          unitPrice: Number(item.unitPrice),
          lineTotal: Number(item.lineTotal),
        })),
      });
    }

    // A few realistic cash drawer movements.
    let cashIn = 0;
    let cashOut = 0;

    if (offset === 11) {
      const existing = await prisma.cashTransaction.findUnique({
        where: { transactionNumber: `COUT-${key}-01` },
        select: { id: true },
      });

      if (!existing) {
        await prisma.cashTransaction.create({
          data: {
            transactionNumber: `COUT-${key}-01`,
            shiftId: shift.id,
            type: 'CASH_OUT',
            amount: '40.00',
            reason: 'Petty cash — milk and ice run',
            createdBy: cashier,
            createdAt: new Date(openedAt.getTime() + 2 * 60 * 60 * 1000),
          },
        });
        cashOut = round2(cashOut + 40);
      }
    }

    if (offset === 7) {
      const existing = await prisma.cashTransaction.findUnique({
        where: { transactionNumber: `CIN-${key}-01` },
        select: { id: true },
      });

      if (!existing) {
        await prisma.cashTransaction.create({
          data: {
            transactionNumber: `CIN-${key}-01`,
            shiftId: shift.id,
            type: 'CASH_IN',
            amount: '100.00',
            reason: 'Change fund top-up',
            createdBy: managerId,
            createdAt: new Date(openedAt.getTime() + 30 * 60 * 1000),
          },
        });
        cashIn = round2(cashIn + 100);
      }
    }

    if (offset === 3) {
      const existing = await prisma.cashTransaction.findUnique({
        where: { transactionNumber: `COUT-${key}-02` },
        select: { id: true },
      });

      if (!existing) {
        await prisma.cashTransaction.create({
          data: {
            transactionNumber: `COUT-${key}-02`,
            shiftId: shift.id,
            type: 'CASH_OUT',
            amount: '25.15',
            reason: 'Cleaning supplies',
            createdBy: cashier,
            createdAt: new Date(openedAt.getTime() + 4 * 60 * 60 * 1000),
          },
        });
        cashOut = round2(cashOut + 25.15);
      }
    }

    // Always consume the deterministic variance draw, even when the shift was
    // already closed on an earlier seed run, so the next run plans the same data.
    const closeVariance = isToday ? 0 : round2((random() - 0.5) * 1.6);

    if (!isToday && existingShift === null && shift.status === 'OPEN') {
      const openingCash = Number(shift.openingCash);
      const expectedCash = round2(openingCash + cashReceived - changeTotal + cashIn - cashOut);
      const actualCash = round2(expectedCash + closeVariance);

      await prisma.shift.update({
        where: { id: shift.id },
        data: {
          status: 'CLOSED',
          closedAt: closeTarget,
          closedBy: managerId,
          expectedCash: money(expectedCash),
          actualCash: money(actualCash),
          cashDifference: money(closeVariance),
        },
      });
    }
  }

  // --------------------------------------------------------------- one refund
  const refundNumber = 'REF-SEED-0001';
  const existingRefund = await prisma.refund.findUnique({
    where: { refundNumber },
    select: { id: true },
  });
  const refundCandidate = seededSales.find((sale) => sale.items.length > 0);

  if (!existingRefund && refundCandidate) {
    const saleItem = refundCandidate.items[0];

    if (saleItem) {
      const refundQuantity = 1;
      const refundAmount = round2((saleItem.lineTotal / saleItem.quantity) * refundQuantity);
      const refundedAt = new Date(refundCandidate.soldAt.getTime() + 45 * 60 * 1000);

      const refund = await prisma.refund.create({
        data: {
          refundNumber,
          saleId: refundCandidate.id,
          storeId: refundCandidate.storeId,
          shiftId: refundCandidate.shiftId,
          cashierId: refundCandidate.cashierId,
          reason: 'Customer ordered the wrong drink size',
          refundAmount: money(refundAmount),
          paymentMethod: 'CARD',
          status: 'COMPLETED',
          refundedAt,
          createdAt: refundedAt,
          items: {
            create: {
              saleItemId: saleItem.id,
              productId: saleItem.productId,
              quantity: refundQuantity,
              unitPrice: money(saleItem.unitPrice),
              refundAmount: money(refundAmount),
              restock: true,
            },
          },
        },
        select: { id: true },
      });

      await prisma.saleItem.update({
        where: { id: saleItem.id },
        data: {
          refundedQuantity: refundQuantity,
          refundedAmount: money(refundAmount),
        },
      });

      await prisma.sale.update({
        where: { id: refundCandidate.id },
        data: { status: 'PARTIALLY_REFUNDED' },
      });

      await prisma.payment.updateMany({
        where: { saleId: refundCandidate.id },
        data: { status: 'PARTIALLY_REFUNDED', refundedAmount: money(refundAmount) },
      });

      await applyStock({
        warehouseId: mainWarehouse.id,
        productId: saleItem.productId,
        delta: refundQuantity,
        type: 'SALE_RETURN',
        referenceType: 'REFUND',
        referenceId: refund.id,
        note: 'Restocked from completed refund',
        createdBy: refundCandidate.cashierId,
        at: refundedAt,
      });
    }
  }

  // -------------------------------------------------------------- stock count
  const countNumber = 'CNT-SEED-0001';
  const existingCount = await prisma.stockCount.findUnique({
    where: { countNumber },
    select: { id: true },
  });

  if (!existingCount) {
    const countedAt = new Date(Date.now() - 2 * 24 * 60 * 60 * 1000);
    const countProducts = productRecords.slice(0, 8);
    const countItems = countProducts.map((product, index) => {
      const systemQuantity = stockByKey.get(stockKey(mainWarehouse.id, product.id)) ?? 0;
      const countedQuantity = index === 3 ? Math.max(0, systemQuantity - 1) : systemQuantity;

      return {
        productId: product.id,
        systemQuantity,
        countedQuantity,
        difference: countedQuantity - systemQuantity,
      };
    });

    await prisma.stockCount.create({
      data: {
        countNumber,
        warehouseId: mainWarehouse.id,
        status: 'COMPLETED',
        countDate: countedAt,
        note: 'Spot count of pastry case and front counter',
        createdBy: stockKeeperId,
        approvedBy: managerId,
        createdAt: countedAt,
        items: { create: countItems },
      },
    });
  }

  // -------------------------------------------------------------- held sales
  const openShift = await prisma.shift.findFirst({
    where: { storeId, status: 'OPEN' },
    orderBy: { openedAt: 'desc' },
    select: { id: true, registerId: true, cashierId: true },
  });

  if (openShift) {
    const heldDefinitions = [
      {
        note: 'SEED-HELD-1 — Oat milk latte and almond croissant for pickup',
        skus: ['ESP-004', 'BAK-002'],
      },
      {
        note: 'SEED-HELD-2 — Two cold brews waiting for mobile order',
        skus: ['ICD-001', 'ICD-001'],
      },
    ];

    for (const definition of heldDefinitions) {
      const marker = definition.note.split(' — ')[0] ?? definition.note;
      const existingHeld = await prisma.heldSale.findFirst({
        where: { storeId, note: { startsWith: marker } },
        select: { id: true },
      });

      if (existingHeld) {
        continue;
      }

      const heldItems = definition.skus
        .map((sku) => productBySku.get(sku))
        .filter((product): product is SeedProduct => Boolean(product))
        .map((product) => ({
          productId: product.id,
          name: product.name,
          sku: product.sku,
          quantity: 1,
          unitPrice: money(product.sellingPrice),
        }));

      await prisma.heldSale.create({
        data: {
          storeId,
          registerId: openShift.registerId,
          shiftId: openShift.id,
          cashierId: openShift.cashierId,
          customerId: walkInCustomer?.id ?? null,
          items: heldItems as unknown as Prisma.InputJsonValue,
          note: definition.note,
          status: 'ON_HOLD',
        },
      });
    }
  }

  // ---------------------------------------------------------------- expenses
  for (const expense of expenseSeeds) {
    const categoryId = expenseCategoryIdByCode.get(expense.categoryCode);

    if (!categoryId) {
      throw new Error(`Unknown expense category ${expense.categoryCode}`);
    }

    const expenseDate = new Date(Date.now() - expense.daysAgo * 24 * 60 * 60 * 1000);

    await prisma.expense.upsert({
      where: { expenseNumber: expense.number },
      update: {
        categoryId,
        paymentMethod: expense.paymentMethod,
        expenseDate,
        description: expense.description,
        referenceNumber: expense.referenceNumber,
        amount: expense.amount,
      },
      create: {
        expenseNumber: expense.number,
        storeId,
        categoryId,
        paymentMethod: expense.paymentMethod,
        expenseDate,
        description: expense.description,
        referenceNumber: expense.referenceNumber,
        amount: expense.amount,
        createdBy: managerId,
        createdAt: expenseDate,
      },
    });
  }

  // ------------------------------------------------------------ store settings
  const storeSettings: Record<string, string | number> = {
    'receipt.footer': 'Thanks for supporting your neighbourhood coffee shop!',
    'inventory.lowStockThreshold': 8,
    'app.name': storeName,
  };

  for (const [key, value] of Object.entries(storeSettings)) {
    await prisma.storeSetting.upsert({
      where: { storeId_key: { storeId, key } },
      update: { value: value as Prisma.InputJsonValue },
      create: { storeId, key, value: value as Prisma.InputJsonValue },
    });
  }

  const defaultTax = taxIdByCode.get('SF_SALES_TAX');
  const taxSetting = await prisma.globalSetting.findUnique({
    where: { key: 'app.defaultTaxId' },
    select: { id: true, value: true },
  });

  if (defaultTax && (!taxSetting || taxSetting.value === null)) {
    await prisma.globalSetting.upsert({
      where: { key: 'app.defaultTaxId' },
      update: { value: defaultTax as Prisma.InputJsonValue },
      create: { key: 'app.defaultTaxId', value: defaultTax as Prisma.InputJsonValue },
    });
  }

  const salesCount = await prisma.sale.count({ where: { storeId } });

  console.log(`Coffee shop demo data ready.`);
  console.log(`  Categories: ${categories.length}`);
  console.log(`  Products: ${products.length}`);
  console.log(`  Customers: ${customers.length}`);
  console.log(`  Suppliers: ${suppliers.length}`);
  console.log(`  Staff: ${demoUsers.length} demo users`);
  console.log(`  Warehouses: ${warehouseList.map((warehouse) => warehouse.code).join(', ')}`);
  console.log(`  Registers: ${registerFront.code}, ${registerPatio.code}`);
  console.log(`  Sales on record: ${salesCount}`);
}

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

  await seedCoffeeShopData({
    storeId: store.id,
    storeName: store.name,
    roleIdByCode,
    passwordHash,
  });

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
