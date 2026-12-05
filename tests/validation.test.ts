import { describe, expect, it } from 'vitest';

import {
  createProductSchema,
  updateProductSchema,
} from '../src/modules/products/product.schemas.js';
import { validateSettingValues } from '../src/modules/settings/setting.keys.js';
import { createTaxSchema } from '../src/modules/taxes/tax.schemas.js';
import {
  createUserSchema,
  updateUserSchema,
  userListQuerySchema,
} from '../src/modules/users/user.schemas.js';
import { assertValidTaxRate } from '../src/modules/taxes/tax.rules.js';
import { Prisma } from '../src/generated/prisma/client.js';

const categoryId = '4a1f0e3a-58e3-4d6f-bc72-5a0f4f6d2e11';
const unitId = 'f3f85b2b-2d9c-4d31-9b7f-6a1c2e3d4f50';

const validProduct = {
  name: 'Latte',
  sku: 'LATTE-1',
  categoryId,
  unitId,
  costPrice: '2.50',
  sellingPrice: 4,
};

describe('product validation', () => {
  it('accepts a valid product and converts prices to decimals', () => {
    const result = createProductSchema.safeParse(validProduct);

    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.sellingPrice.toString()).toBe('4');
    }
  });

  it('rejects negative prices', () => {
    expect(createProductSchema.safeParse({ ...validProduct, sellingPrice: -1 }).success).toBe(
      false,
    );
    expect(createProductSchema.safeParse({ ...validProduct, costPrice: '-1.00' }).success).toBe(
      false,
    );
  });

  it('rejects unknown fields', () => {
    expect(createProductSchema.safeParse({ ...validProduct, unexpected: true }).success).toBe(
      false,
    );
  });

  it('rejects an empty update payload', () => {
    expect(updateProductSchema.safeParse({}).success).toBe(false);
  });
});

describe('tax validation', () => {
  it('rejects percentage rates above 100', () => {
    expect(() => assertValidTaxRate('PERCENTAGE', new Prisma.Decimal('100.01'))).toThrow();
  });

  it('allows fixed rates above 100', () => {
    expect(() => assertValidTaxRate('FIXED', new Prisma.Decimal('150'))).not.toThrow();
  });

  it('rejects negative rates', () => {
    expect(() => assertValidTaxRate('FIXED', new Prisma.Decimal('-1'))).toThrow();
  });

  it('requires a known tax type', () => {
    expect(
      createTaxSchema.safeParse({
        name: 'VAT',
        code: 'VAT',
        rate: '12.5',
        type: 'UNKNOWN',
      }).success,
    ).toBe(false);
  });
});

describe('user validation', () => {
  const validUser = {
    name: 'Alice',
    username: 'alice',
    email: 'alice@example.com',
    password: 'a-strong-password',
    roleIds: ['3f2f3a1e-8c8f-4b9e-9f0e-8f0e7f3c2a11'],
  };

  it('accepts a valid user payload', () => {
    expect(createUserSchema.safeParse(validUser).success).toBe(true);
  });

  it('requires at least one role', () => {
    expect(createUserSchema.safeParse({ ...validUser, roleIds: [] }).success).toBe(false);
  });

  it('rejects short passwords', () => {
    expect(createUserSchema.safeParse({ ...validUser, password: 'short' }).success).toBe(false);
  });

  it('does not allow password changes through the profile update schema', () => {
    expect(updateUserSchema.safeParse({ password: 'another-strong-pass' }).success).toBe(false);
  });

  it('coerces pagination and rejects unknown query fields', () => {
    const parsed = userListQuerySchema.parse({ page: '2', limit: '50' });

    expect(parsed.page).toBe(2);
    expect(parsed.limit).toBe(50);
    expect(userListQuerySchema.safeParse({ page: '1', unknown: 'x' }).success).toBe(false);
  });
});

describe('settings validation', () => {
  it('normalizes known setting values', () => {
    expect(validateSettingValues({ 'app.currency': 'usd' })).toEqual({
      'app.currency': 'USD',
    });
    expect(validateSettingValues({ 'inventory.lowStockThreshold': '10' })).toEqual({
      'inventory.lowStockThreshold': 10,
    });
  });

  it('rejects unknown setting keys', () => {
    expect(() => validateSettingValues({ 'app.unknown': true })).toThrow();
  });

  it('rejects invalid setting values', () => {
    expect(() => validateSettingValues({ 'app.timeFormat': '36h' })).toThrow();
  });
});
