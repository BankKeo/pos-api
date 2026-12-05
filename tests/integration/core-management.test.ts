import request from 'supertest';
import { beforeAll, describe, expect, it } from 'vitest';

import { app } from '../../src/app.js';

const describeDb = process.env.RUN_DB_TESTS === '1' ? describe : describe.skip;

const suffix = `${Date.now().toString(36)}${Math.floor(Math.random() * 1000)}`;

const bearer = (token: string) => ({ Authorization: `Bearer ${token}` });

interface RoleSummary {
  id: string;
  code: string;
}

interface StoreSummary {
  id: string;
  code: string;
}

interface UserSummary {
  id: string;
  username: string;
}

interface CategorySummary {
  id: string;
  code: string;
}

interface UnitSummary {
  id: string;
  code: string;
}

describeDb('Phase 1 core management API', () => {
  let adminToken = '';
  let adminId = '';
  let cashierToken = '';
  let cashierRoleId = '';
  let productsViewPermissionId = '';
  let productsCreatePermissionId = '';
  let storeA: StoreSummary;
  let storeB: StoreSummary;
  let cashier: UserSummary;
  let parentCategory: CategorySummary;
  let childCategory: CategorySummary;
  let pcsUnit: UnitSummary;

  beforeAll(async () => {
    const login = await request(app).post('/api/v1/auth/login').send({
      email: 'admin@test.local',
      password: 'TestAdmin-2026!',
    });

    expect(login.status).toBe(200);
    adminToken = login.body.data.accessToken;
    adminId = login.body.data.user.id;

    const roles = await request(app).get('/api/v1/roles?limit=100').set(bearer(adminToken));

    cashierRoleId = (roles.body.data as RoleSummary[]).find((role) => role.code === 'CASHIER')!.id;

    const permissions = await request(app)
      .get('/api/v1/permissions?limit=100')
      .set(bearer(adminToken));

    const permissionList = permissions.body.data as Array<{ id: string; code: string }>;
    productsViewPermissionId = permissionList.find(
      (permission) => permission.code === 'products.view',
    )!.id;
    productsCreatePermissionId = permissionList.find(
      (permission) => permission.code === 'products.create',
    )!.id;

    const storeAResponse = await request(app)
      .post('/api/v1/stores')
      .set(bearer(adminToken))
      .send({ name: `Store A ${suffix}`, code: `A_${suffix}` });

    expect(storeAResponse.status).toBe(201);
    storeA = storeAResponse.body.data;

    const storeBResponse = await request(app)
      .post('/api/v1/stores')
      .set(bearer(adminToken))
      .send({ name: `Store B ${suffix}`, code: `B_${suffix}` });

    expect(storeBResponse.status).toBe(201);
    storeB = storeBResponse.body.data;

    const cashierResponse = await request(app)
      .post('/api/v1/users')
      .set(bearer(adminToken))
      .send({
        name: 'Cashier One',
        username: `cashier_${suffix}`,
        email: `cashier_${suffix}@example.com`,
        password: 'Cashier-2026!',
        roleIds: [cashierRoleId],
        storeIds: [storeA.id],
        defaultStoreId: storeA.id,
      });

    expect(cashierResponse.status).toBe(201);
    cashier = cashierResponse.body.data;

    const cashierLogin = await request(app)
      .post('/api/v1/auth/login')
      .send({
        email: `cashier_${suffix}@example.com`,
        password: 'Cashier-2026!',
      });

    expect(cashierLogin.status).toBe(200);
    cashierToken = cashierLogin.body.data.accessToken;

    const units = await request(app).get('/api/v1/units?limit=100').set(bearer(adminToken));

    pcsUnit = (units.body.data as UnitSummary[]).find((unit) => unit.code === 'PCS')!;

    const parentResponse = await request(app)
      .post('/api/v1/categories')
      .set(bearer(adminToken))
      .send({ name: 'Drinks', code: `DRINKS_${suffix}` });

    expect(parentResponse.status).toBe(201);
    parentCategory = parentResponse.body.data;

    const childResponse = await request(app)
      .post('/api/v1/categories')
      .set(bearer(adminToken))
      .send({
        name: 'Coffee',
        code: `COFFEE_${suffix}`,
        parentId: parentCategory.id,
      });

    expect(childResponse.status).toBe(201);
    childCategory = childResponse.body.data;
  });

  it('authenticates the seeded administrator and never exposes password hashes', async () => {
    const response = await request(app).get('/api/v1/auth/me').set(bearer(adminToken));

    expect(response.status).toBe(200);
    expect(response.body.data.roles.map((role: RoleSummary) => role.code)).toContain('SUPER_ADMIN');
    expect(response.body.data.permissions).toContain('users.view');
    expect(response.body.data).not.toHaveProperty('passwordHash');
  });

  it('enforces unique store codes', async () => {
    const duplicate = await request(app)
      .post('/api/v1/stores')
      .set(bearer(adminToken))
      .send({ name: 'Duplicate', code: storeA.code });

    expect(duplicate.status).toBe(409);
    expect(duplicate.body.error.code).toBe('CONFLICT');
  });

  it('enforces unique usernames', async () => {
    const duplicate = await request(app)
      .post('/api/v1/users')
      .set(bearer(adminToken))
      .send({
        name: 'Duplicate User',
        username: cashier.username,
        email: `duplicate_${suffix}@example.com`,
        password: 'Another-2026!',
        roleIds: [cashierRoleId],
      });

    expect(duplicate.status).toBe(409);
    expect(duplicate.body.error.code).toBe('CONFLICT');
  });

  it('applies role permissions to cashiers', async () => {
    const list = await request(app).get('/api/v1/products').set(bearer(cashierToken));

    expect(list.status).toBe(200);

    const create = await request(app).post('/api/v1/products').set(bearer(cashierToken)).send({});

    expect(create.status).toBe(403);
    expect(create.body.error.code).toBe('FORBIDDEN');
  });

  it('enforces store-level access', async () => {
    const assignedStore = await request(app)
      .get(`/api/v1/stores/${storeA.id}`)
      .set(bearer(cashierToken));

    expect(assignedStore.status).toBe(200);

    const otherStore = await request(app)
      .get(`/api/v1/stores/${storeB.id}`)
      .set(bearer(cashierToken));

    expect(otherStore.status).toBe(403);
    expect(otherStore.body.error.code).toBe('STORE_ACCESS_DENIED');
  });

  it('prevents circular category hierarchies', async () => {
    const cycle = await request(app)
      .patch(`/api/v1/categories/${parentCategory.id}`)
      .set(bearer(adminToken))
      .send({ parentId: childCategory.id });

    expect(cycle.status).toBe(400);
    expect(cycle.body.error.code).toBe('CATEGORY_CYCLE');

    const selfParent = await request(app)
      .patch(`/api/v1/categories/${parentCategory.id}`)
      .set(bearer(adminToken))
      .send({ parentId: parentCategory.id });

    expect(selfParent.status).toBe(400);
    expect(selfParent.body.error.code).toBe('CATEGORY_CYCLE');
  });

  it('validates product prices and unique SKUs', async () => {
    const negative = await request(app)
      .post('/api/v1/products')
      .set(bearer(adminToken))
      .send({
        name: 'Negative Latte',
        sku: `NEG_${suffix}`,
        categoryId: childCategory.id,
        unitId: pcsUnit.id,
        costPrice: '2.00',
        sellingPrice: '-1.00',
      });

    expect(negative.status).toBe(400);
    expect(negative.body.error.code).toBe('VALIDATION_ERROR');

    const product = await request(app)
      .post('/api/v1/products')
      .set(bearer(adminToken))
      .send({
        name: 'Latte',
        sku: `LATTE_${suffix}`,
        categoryId: childCategory.id,
        unitId: pcsUnit.id,
        costPrice: '2.50',
        sellingPrice: '4.00',
      });

    expect(product.status).toBe(201);
    expect(product.body.data.sellingPrice).toBe('4');

    const duplicate = await request(app)
      .post('/api/v1/products')
      .set(bearer(adminToken))
      .send({
        name: 'Duplicate Latte',
        sku: `LATTE_${suffix}`,
        categoryId: childCategory.id,
        unitId: pcsUnit.id,
        costPrice: '2.50',
        sellingPrice: '4.00',
      });

    expect(duplicate.status).toBe(409);
  });

  it('validates percentage tax rates', async () => {
    const response = await request(app)
      .post('/api/v1/taxes')
      .set(bearer(adminToken))
      .send({
        name: 'Too High',
        code: `HIGH_${suffix}`,
        rate: '150',
        type: 'PERCENTAGE',
      });

    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe('INVALID_TAX_RATE');
  });

  it('manages global and store settings', async () => {
    const globalUpdate = await request(app)
      .put('/api/v1/settings')
      .set(bearer(adminToken))
      .send({ settings: { 'app.name': 'Integration POS' } });

    expect(globalUpdate.status).toBe(200);

    const storeUpdate = await request(app)
      .put(`/api/v1/settings/stores/${storeA.id}`)
      .set(bearer(adminToken))
      .send({ settings: { 'receipt.footer': `Thanks ${suffix}` } });

    expect(storeUpdate.status).toBe(200);
    expect(storeUpdate.body.data.effective['receipt.footer']).toBe(`Thanks ${suffix}`);
    expect(storeUpdate.body.data.effective['app.name']).toBe('Integration POS');

    const invalid = await request(app)
      .put('/api/v1/settings')
      .set(bearer(adminToken))
      .send({ settings: { 'app.unknown': true } });

    expect(invalid.status).toBe(400);
    expect(invalid.body.error.code).toBe('INVALID_SETTING');
  });

  it('creates roles and assigns permissions', async () => {
    const role = await request(app)
      .post('/api/v1/roles')
      .set(bearer(adminToken))
      .send({ name: 'Product Viewer', code: `PRODUCT_VIEW_${suffix}` });

    expect(role.status).toBe(201);

    const assigned = await request(app)
      .put(`/api/v1/roles/${role.body.data.id}/permissions`)
      .set(bearer(adminToken))
      .send({ permissionIds: [productsViewPermissionId, productsCreatePermissionId] });

    expect(assigned.status).toBe(200);
    expect(
      assigned.body.data.permissions.map((permission: { code: string }) => permission.code),
    ).toEqual(expect.arrayContaining(['products.view', 'products.create']));

    const deleted = await request(app)
      .delete(`/api/v1/roles/${role.body.data.id}`)
      .set(bearer(adminToken));

    expect(deleted.status).toBe(204);
  });

  it('protects the last active administrator and self-management', async () => {
    const demote = await request(app)
      .patch(`/api/v1/users/${adminId}`)
      .set(bearer(adminToken))
      .send({ roleIds: [cashierRoleId] });

    expect(demote.status).toBe(409);
    expect(demote.body.error.code).toBe('LAST_ADMIN');

    const deactivate = await request(app)
      .post(`/api/v1/users/${adminId}/deactivate`)
      .set(bearer(adminToken));

    expect(deactivate.status).toBe(400);
    expect(deactivate.body.error.code).toBe('SELF_DEACTIVATION');

    const remove = await request(app).delete(`/api/v1/users/${adminId}`).set(bearer(adminToken));

    expect(remove.status).toBe(400);
    expect(remove.body.error.code).toBe('SELF_DELETE');
  });

  it('records administrative actions in the audit log', async () => {
    const response = await request(app).get('/api/v1/audit-logs?limit=100').set(bearer(adminToken));

    expect(response.status).toBe(200);
    expect(response.body.data.length).toBeGreaterThan(0);
    expect(response.body.data.map((entry: { module: string }) => entry.module)).toEqual(
      expect.arrayContaining(['stores', 'users', 'products']),
    );
  });
});
