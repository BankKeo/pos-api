import request from 'supertest';
import { beforeAll, describe, expect, it } from 'vitest';

import { app } from '../../src/app.js';

const describeDb = process.env.RUN_DB_TESTS === '1' ? describe : describe.skip;

const suffix = `${Date.now().toString(36)}${Math.floor(Math.random() * 1000)}`;

const bearer = (token: string) => ({ Authorization: `Bearer ${token}` });

const num = (value: unknown) => Number(value);

interface Ref {
  id: string;
  code?: string;
  name?: string;
}

interface ProductRef {
  id: string;
  sku: string;
}

describeDb('Phase 2 inventory management API', () => {
  let adminToken = '';
  let stockKeeperToken = '';
  let cashierToken = '';
  let storeA: Ref;
  let storeB: Ref;
  let warehouseA1: Ref;
  let warehouseA2: Ref;
  let warehouseB1: Ref;
  let productA: ProductRef;
  let productB: ProductRef;
  let supplier: Ref;
  let adjustmentId = '';
  let purchaseOrderId = '';
  let firstReceiptId = '';
  let transferId = '';
  let stockCountId = '';
  let categoryId = '';
  let unitId = '';

  beforeAll(async () => {
    const login = await request(app).post('/api/v1/auth/login').send({
      email: 'admin@test.local',
      password: 'TestAdmin-2026!',
    });

    expect(login.status).toBe(200);
    adminToken = login.body.data.accessToken;

    const roles = await request(app).get('/api/v1/roles?limit=100').set(bearer(adminToken));
    const roleList = roles.body.data as Array<Ref & { code: string }>;
    const stockKeeperRoleId = roleList.find((role) => role.code === 'STOCK_KEEPER')!.id;
    const cashierRoleId = roleList.find((role) => role.code === 'CASHIER')!.id;

    const stores = await request(app).get('/api/v1/stores?limit=100').set(bearer(adminToken));
    storeA = (stores.body.data as Ref[]).find((store) => store.code === 'TESTMAIN')!;
    expect(storeA).toBeDefined();

    const storeBResponse = await request(app)
      .post('/api/v1/stores')
      .set(bearer(adminToken))
      .send({ name: `Inventory Store B ${suffix}`, code: `INVB_${suffix}` });
    expect(storeBResponse.status).toBe(201);
    storeB = storeBResponse.body.data;

    const warehouseA1Response = await request(app)
      .post('/api/v1/warehouses')
      .set(bearer(adminToken))
      .send({
        storeId: storeA.id,
        name: `Main Warehouse ${suffix}`,
        code: `WH_A1_${suffix}`,
        isDefault: true,
      });
    expect(warehouseA1Response.status).toBe(201);
    warehouseA1 = warehouseA1Response.body.data;

    const warehouseA2Response = await request(app)
      .post('/api/v1/warehouses')
      .set(bearer(adminToken))
      .send({ storeId: storeA.id, name: `Back Warehouse ${suffix}`, code: `WH_A2_${suffix}` });
    expect(warehouseA2Response.status).toBe(201);
    warehouseA2 = warehouseA2Response.body.data;

    const warehouseB1Response = await request(app)
      .post('/api/v1/warehouses')
      .set(bearer(adminToken))
      .send({ storeId: storeB.id, name: `Other Warehouse ${suffix}`, code: `WH_B1_${suffix}` });
    expect(warehouseB1Response.status).toBe(201);
    warehouseB1 = warehouseB1Response.body.data;

    const units = await request(app).get('/api/v1/units?limit=100').set(bearer(adminToken));
    unitId = (units.body.data as Ref[]).find((unit) => unit.code === 'PCS')!.id;

    const categoryResponse = await request(app)
      .post('/api/v1/categories')
      .set(bearer(adminToken))
      .send({ name: `Inventory Items ${suffix}`, code: `INV_${suffix}` });
    expect(categoryResponse.status).toBe(201);
    categoryId = categoryResponse.body.data.id;

    const productAResponse = await request(app)
      .post('/api/v1/products')
      .set(bearer(adminToken))
      .send({
        name: `Coffee Beans ${suffix}`,
        sku: `BEANS_${suffix}`,
        categoryId,
        unitId,
        costPrice: '2.00',
        sellingPrice: '5.00',
      });
    expect(productAResponse.status).toBe(201);
    productA = productAResponse.body.data;

    const productBResponse = await request(app)
      .post('/api/v1/products')
      .set(bearer(adminToken))
      .send({
        name: `Paper Cups ${suffix}`,
        sku: `CUPS_${suffix}`,
        categoryId,
        unitId,
        costPrice: '0.10',
        sellingPrice: '0.25',
      });
    expect(productBResponse.status).toBe(201);
    productB = productBResponse.body.data;

    const supplierResponse = await request(app)
      .post('/api/v1/suppliers')
      .set(bearer(adminToken))
      .send({ name: `Inventory Supplier ${suffix}`, code: `SUP_${suffix}` });
    expect(supplierResponse.status).toBe(201);
    supplier = supplierResponse.body.data;

    const stockKeeperResponse = await request(app)
      .post('/api/v1/users')
      .set(bearer(adminToken))
      .send({
        name: 'Stock Keeper',
        username: `stockkeeper_${suffix}`,
        email: `stockkeeper_${suffix}@example.com`,
        password: 'StockKeeper-2026!',
        roleIds: [stockKeeperRoleId],
        storeIds: [storeA.id],
        defaultStoreId: storeA.id,
      });
    expect(stockKeeperResponse.status).toBe(201);

    const stockKeeperLogin = await request(app)
      .post('/api/v1/auth/login')
      .send({
        email: `stockkeeper_${suffix}@example.com`,
        password: 'StockKeeper-2026!',
      });
    expect(stockKeeperLogin.status).toBe(200);
    stockKeeperToken = stockKeeperLogin.body.data.accessToken;

    const cashierResponse = await request(app)
      .post('/api/v1/users')
      .set(bearer(adminToken))
      .send({
        name: 'Inventory Cashier',
        username: `invcashier_${suffix}`,
        email: `invcashier_${suffix}@example.com`,
        password: 'CashierUser-2026!',
        roleIds: [cashierRoleId],
        storeIds: [storeA.id],
        defaultStoreId: storeA.id,
      });
    expect(cashierResponse.status).toBe(201);

    const cashierLogin = await request(app)
      .post('/api/v1/auth/login')
      .send({
        email: `invcashier_${suffix}@example.com`,
        password: 'CashierUser-2026!',
      });
    expect(cashierLogin.status).toBe(200);
    cashierToken = cashierLogin.body.data.accessToken;
  });

  it('supports warehouse CRUD and keeps a single default per store', async () => {
    const list = await request(app)
      .get(`/api/v1/warehouses?storeId=${storeA.id}`)
      .set(bearer(adminToken));

    expect(list.status).toBe(200);
    expect(list.body.data.map((warehouse: Ref) => warehouse.id)).toContain(warehouseA1.id);

    const duplicate = await request(app)
      .post('/api/v1/warehouses')
      .set(bearer(adminToken))
      .send({ storeId: storeA.id, name: 'Duplicate', code: warehouseA1.code });
    expect(duplicate.status).toBe(409);

    const third = await request(app)
      .post('/api/v1/warehouses')
      .set(bearer(adminToken))
      .send({ storeId: storeA.id, name: 'Temporary', code: `WH_TMP_${suffix}`, isDefault: true });
    expect(third.status).toBe(201);

    const previousDefault = await request(app)
      .get(`/api/v1/warehouses/${warehouseA1.id}`)
      .set(bearer(adminToken));
    expect(previousDefault.body.data.isDefault).toBe(false);

    const deactivateDefault = await request(app)
      .post(`/api/v1/warehouses/${third.body.data.id}/deactivate`)
      .set(bearer(adminToken));
    expect(deactivateDefault.status).toBe(409);
    expect(deactivateDefault.body.error.code).toBe('DEFAULT_WAREHOUSE');

    const restore = await request(app)
      .patch(`/api/v1/warehouses/${warehouseA1.id}`)
      .set(bearer(adminToken))
      .send({ isDefault: true });
    expect(restore.status).toBe(200);

    const deleted = await request(app)
      .delete(`/api/v1/warehouses/${third.body.data.id}`)
      .set(bearer(adminToken));
    expect(deleted.status).toBe(204);
  });

  it('enforces warehouse permissions and store access', async () => {
    const keeperList = await request(app).get('/api/v1/warehouses').set(bearer(stockKeeperToken));
    expect(keeperList.status).toBe(200);

    const keeperCreate = await request(app)
      .post('/api/v1/warehouses')
      .set(bearer(stockKeeperToken))
      .send({ storeId: storeA.id, name: 'Nope', code: `WH_NO_${suffix}` });
    expect(keeperCreate.status).toBe(403);

    const otherStore = await request(app)
      .get(`/api/v1/warehouses/${warehouseB1.id}`)
      .set(bearer(stockKeeperToken));
    expect(otherStore.status).toBe(403);
    expect(otherStore.body.error.code).toBe('STORE_ACCESS_DENIED');

    const cashierCreate = await request(app)
      .post('/api/v1/warehouses')
      .set(bearer(cashierToken))
      .send({ storeId: storeA.id, name: 'Nope', code: `WH_CASH_${suffix}` });
    expect(cashierCreate.status).toBe(403);
  });

  it('creates stock through an approved adjustment and records movements', async () => {
    const created = await request(app)
      .post('/api/v1/stock-adjustments')
      .set(bearer(adminToken))
      .send({
        warehouseId: warehouseA1.id,
        reason: 'Opening stock',
        items: [
          { productId: productA.id, countedQuantity: '10', unitCost: '2.00' },
          { productId: productB.id, countedQuantity: '5' },
        ],
      });

    expect(created.status).toBe(201);
    adjustmentId = created.body.data.id;
    expect(created.body.data.status).toBe('DRAFT');
    expect(created.body.data.items).toHaveLength(2);
    const lineA = created.body.data.items.find(
      (item: { productId: string }) => item.productId === productA.id,
    );
    expect(num(lineA.systemQuantity)).toBe(0);
    expect(num(lineA.difference)).toBe(10);

    const updated = await request(app)
      .patch(`/api/v1/stock-adjustments/${adjustmentId}`)
      .set(bearer(adminToken))
      .send({
        items: [
          { productId: productA.id, countedQuantity: '12' },
          { productId: productB.id, countedQuantity: '5' },
        ],
      });
    expect(updated.status).toBe(200);

    const approved = await request(app)
      .post(`/api/v1/stock-adjustments/${adjustmentId}/approve`)
      .set(bearer(adminToken));
    expect(approved.status).toBe(200);
    expect(approved.body.data.status).toBe('APPROVED');
    expect(approved.body.data.approvedBy).toBeTruthy();

    const inventory = await request(app)
      .get(`/api/v1/inventory?warehouseId=${warehouseA1.id}`)
      .set(bearer(adminToken));
    expect(inventory.status).toBe(200);
    const stockA = inventory.body.data.find(
      (row: { productId: string }) => row.productId === productA.id,
    );
    const stockB = inventory.body.data.find(
      (row: { productId: string }) => row.productId === productB.id,
    );
    expect(num(stockA.quantity)).toBe(12);
    expect(num(stockA.availableQuantity)).toBe(12);
    expect(num(stockB.quantity)).toBe(5);

    const byProduct = await request(app)
      .get(`/api/v1/inventory/${productA.id}`)
      .set(bearer(adminToken));
    expect(byProduct.status).toBe(200);
    expect(num(byProduct.body.data.totals.quantity)).toBe(12);

    const lowStock = await request(app)
      .get(`/api/v1/inventory/low-stock?warehouseId=${warehouseA1.id}&threshold=10`)
      .set(bearer(adminToken));
    expect(lowStock.status).toBe(200);
    expect(lowStock.body.meta.lowStockThreshold).toBe(10);
    expect(lowStock.body.data.map((row: { productId: string }) => row.productId)).toEqual([
      productB.id,
    ]);

    const movements = await request(app)
      .get(
        `/api/v1/stock-movements?warehouseId=${warehouseA1.id}&referenceType=STOCK_ADJUSTMENT&referenceId=${adjustmentId}`,
      )
      .set(bearer(adminToken));
    expect(movements.status).toBe(200);
    expect(movements.body.data).toHaveLength(2);
    expect(movements.body.data[0].type).toBe('ADJUSTMENT_IN');
    expect(num(movements.body.data[0].beforeQuantity)).toBe(0);
    expect(num(movements.body.data[0].afterQuantity)).toBeGreaterThan(0);
  });

  it('prevents duplicate processing and invalid status transitions', async () => {
    const approveAgain = await request(app)
      .post(`/api/v1/stock-adjustments/${adjustmentId}/approve`)
      .set(bearer(adminToken));
    expect(approveAgain.status).toBe(409);
    expect(approveAgain.body.error.code).toBe('INVALID_STATUS_TRANSITION');

    const editApproved = await request(app)
      .patch(`/api/v1/stock-adjustments/${adjustmentId}`)
      .set(bearer(adminToken))
      .send({ reason: 'Changed' });
    expect(editApproved.status).toBe(409);

    const cancelApproved = await request(app)
      .post(`/api/v1/stock-adjustments/${adjustmentId}/cancel`)
      .set(bearer(adminToken));
    expect(cancelApproved.status).toBe(409);
  });

  it('calculates purchase order totals and supports partial receiving', async () => {
    const created = await request(app)
      .post('/api/v1/purchase-orders')
      .set(bearer(adminToken))
      .send({
        storeId: storeA.id,
        supplierId: supplier.id,
        warehouseId: warehouseA1.id,
        items: [
          {
            productId: productA.id,
            quantity: '10',
            unitCost: '2.50',
            discountAmount: '1.00',
            taxAmount: '0.50',
          },
          { productId: productB.id, quantity: '4', unitCost: '3.00' },
        ],
      });

    expect(created.status).toBe(201);
    purchaseOrderId = created.body.data.id;
    expect(created.body.data.status).toBe('DRAFT');
    expect(num(created.body.data.subtotal)).toBe(37);
    expect(num(created.body.data.discountAmount)).toBe(1);
    expect(num(created.body.data.taxAmount)).toBe(0.5);
    expect(num(created.body.data.totalAmount)).toBe(36.5);

    const invalid = await request(app)
      .post('/api/v1/purchase-orders')
      .set(bearer(adminToken))
      .send({
        storeId: storeA.id,
        supplierId: supplier.id,
        warehouseId: warehouseA1.id,
        items: [
          { productId: productA.id, quantity: '1', unitCost: '1.00', discountAmount: '2.00' },
        ],
      });
    expect(invalid.status).toBe(400);
    expect(invalid.body.error.code).toBe('INVALID_DISCOUNT');

    const approved = await request(app)
      .post(`/api/v1/purchase-orders/${purchaseOrderId}/approve`)
      .set(bearer(adminToken));
    expect(approved.status).toBe(200);
    expect(approved.body.data.status).toBe('APPROVED');

    const overReceipt = await request(app)
      .post('/api/v1/goods-receipts')
      .set(bearer(adminToken))
      .send({
        purchaseOrderId,
        items: [{ productId: productA.id, receivedQuantity: '11' }],
      });
    expect(overReceipt.status).toBe(409);
    expect(overReceipt.body.error.code).toBe('OVER_RECEIPT');

    const receipt = await request(app)
      .post('/api/v1/goods-receipts')
      .set(bearer(adminToken))
      .send({
        purchaseOrderId,
        items: [
          { productId: productA.id, receivedQuantity: '6' },
          { productId: productB.id, receivedQuantity: '4' },
        ],
      });
    expect(receipt.status).toBe(201);
    firstReceiptId = receipt.body.data.id;
    expect(receipt.body.data.status).toBe('DRAFT');

    const beforeReceiptStock = await request(app)
      .get(`/api/v1/inventory?warehouseId=${warehouseA1.id}`)
      .set(bearer(adminToken));
    const beforeA = beforeReceiptStock.body.data.find(
      (row: { productId: string }) => row.productId === productA.id,
    );
    expect(num(beforeA.quantity)).toBe(12);

    const completed = await request(app)
      .post(`/api/v1/goods-receipts/${firstReceiptId}/complete`)
      .set(bearer(adminToken));
    expect(completed.status).toBe(200);
    expect(completed.body.data.status).toBe('COMPLETED');

    const afterReceiptStock = await request(app)
      .get(`/api/v1/inventory?warehouseId=${warehouseA1.id}`)
      .set(bearer(adminToken));
    const afterA = afterReceiptStock.body.data.find(
      (row: { productId: string }) => row.productId === productA.id,
    );
    const afterB = afterReceiptStock.body.data.find(
      (row: { productId: string }) => row.productId === productB.id,
    );
    expect(num(afterA.quantity)).toBe(18);
    expect(num(afterB.quantity)).toBe(9);

    const orderAfter = await request(app)
      .get(`/api/v1/purchase-orders/${purchaseOrderId}`)
      .set(bearer(adminToken));
    expect(orderAfter.body.data.status).toBe('PARTIALLY_RECEIVED');

    const duplicate = await request(app)
      .post(`/api/v1/goods-receipts/${firstReceiptId}/complete`)
      .set(bearer(adminToken));
    expect(duplicate.status).toBe(409);

    const secondReceipt = await request(app)
      .post('/api/v1/goods-receipts')
      .set(bearer(adminToken))
      .send({ purchaseOrderId, items: [{ productId: productA.id, receivedQuantity: '4' }] });
    expect(secondReceipt.status).toBe(201);

    const secondComplete = await request(app)
      .post(`/api/v1/goods-receipts/${secondReceipt.body.data.id}/complete`)
      .set(bearer(adminToken));
    expect(secondComplete.status).toBe(200);

    const receivedOrder = await request(app)
      .get(`/api/v1/purchase-orders/${purchaseOrderId}`)
      .set(bearer(adminToken));
    expect(receivedOrder.body.data.status).toBe('RECEIVED');

    const cancelReceived = await request(app)
      .post(`/api/v1/purchase-orders/${purchaseOrderId}/cancel`)
      .set(bearer(adminToken));
    expect(cancelReceived.status).toBe(409);
  });

  it('transfers stock between warehouses atomically', async () => {
    const sameWarehouse = await request(app)
      .post('/api/v1/stock-transfers')
      .set(bearer(adminToken))
      .send({
        fromWarehouseId: warehouseA1.id,
        toWarehouseId: warehouseA1.id,
        items: [{ productId: productA.id, quantity: '1' }],
      });
    expect(sameWarehouse.status).toBe(400);

    const insufficient = await request(app)
      .post('/api/v1/stock-transfers')
      .set(bearer(adminToken))
      .send({
        fromWarehouseId: warehouseA1.id,
        toWarehouseId: warehouseA2.id,
        items: [{ productId: productA.id, quantity: '9999' }],
      });
    expect(insufficient.status).toBe(409);
    expect(insufficient.body.error.code).toBe('INSUFFICIENT_STOCK');

    const created = await request(app)
      .post('/api/v1/stock-transfers')
      .set(bearer(adminToken))
      .send({
        fromWarehouseId: warehouseA1.id,
        toWarehouseId: warehouseA2.id,
        items: [{ productId: productA.id, quantity: '7' }],
      });
    expect(created.status).toBe(201);
    transferId = created.body.data.id;

    const completeBeforeApprove = await request(app)
      .post(`/api/v1/stock-transfers/${transferId}/complete`)
      .set(bearer(adminToken));
    expect(completeBeforeApprove.status).toBe(409);

    const approved = await request(app)
      .post(`/api/v1/stock-transfers/${transferId}/approve`)
      .set(bearer(adminToken));
    expect(approved.status).toBe(200);
    expect(approved.body.data.status).toBe('APPROVED');

    const completed = await request(app)
      .post(`/api/v1/stock-transfers/${transferId}/complete`)
      .set(bearer(adminToken));
    expect(completed.status).toBe(200);
    expect(completed.body.data.status).toBe('COMPLETED');

    const inventory = await request(app)
      .get(`/api/v1/inventory?productId=${productA.id}`)
      .set(bearer(adminToken));
    const source = inventory.body.data.find(
      (row: { warehouseId: string }) => row.warehouseId === warehouseA1.id,
    );
    const destination = inventory.body.data.find(
      (row: { warehouseId: string }) => row.warehouseId === warehouseA2.id,
    );
    expect(num(source.quantity)).toBe(15);
    expect(num(destination.quantity)).toBe(7);

    const duplicate = await request(app)
      .post(`/api/v1/stock-transfers/${transferId}/complete`)
      .set(bearer(adminToken));
    expect(duplicate.status).toBe(409);

    const cancelCompleted = await request(app)
      .post(`/api/v1/stock-transfers/${transferId}/cancel`)
      .set(bearer(adminToken));
    expect(cancelCompleted.status).toBe(409);

    const movements = await request(app)
      .get(`/api/v1/stock-movements?referenceType=STOCK_TRANSFER&referenceId=${transferId}`)
      .set(bearer(adminToken));
    expect(movements.body.data.map((movement: { type: string }) => movement.type).sort()).toEqual([
      'TRANSFER_IN',
      'TRANSFER_OUT',
    ]);
  });

  it('applies stock count differences on approval only', async () => {
    const created = await request(app)
      .post('/api/v1/stock-counts')
      .set(bearer(adminToken))
      .send({ warehouseId: warehouseA1.id, note: 'Monthly count' });

    expect(created.status).toBe(201);
    stockCountId = created.body.data.id;
    expect(created.body.data.status).toBe('IN_PROGRESS');
    expect(created.body.data.items.length).toBeGreaterThan(0);

    const counted = await request(app)
      .patch(`/api/v1/stock-counts/${stockCountId}`)
      .set(bearer(adminToken))
      .send({
        items: [
          { productId: productA.id, countedQuantity: '14' },
          { productId: productB.id, countedQuantity: '9' },
        ],
      });
    expect(counted.status).toBe(200);

    const lineA = counted.body.data.items.find(
      (item: { productId: string }) => item.productId === productA.id,
    );
    expect(num(lineA.systemQuantity)).toBe(15);
    expect(num(lineA.difference)).toBe(-1);

    const beforeApproval = await request(app)
      .get(`/api/v1/inventory?warehouseId=${warehouseA1.id}`)
      .set(bearer(adminToken));
    const beforeA = beforeApproval.body.data.find(
      (row: { productId: string }) => row.productId === productA.id,
    );
    expect(num(beforeA.quantity)).toBe(15);

    const approved = await request(app)
      .post(`/api/v1/stock-counts/${stockCountId}/approve`)
      .set(bearer(adminToken));
    expect(approved.status).toBe(200);
    expect(approved.body.data.status).toBe('COMPLETED');

    const afterApproval = await request(app)
      .get(`/api/v1/inventory?warehouseId=${warehouseA1.id}`)
      .set(bearer(adminToken));
    const afterA = afterApproval.body.data.find(
      (row: { productId: string }) => row.productId === productA.id,
    );
    expect(num(afterA.quantity)).toBe(14);

    const movement = await request(app)
      .get(`/api/v1/stock-movements?referenceType=STOCK_COUNT&referenceId=${stockCountId}`)
      .set(bearer(adminToken));
    expect(movement.body.data).toHaveLength(1);
    expect(movement.body.data[0].type).toBe('STOCK_COUNT');
    expect(num(movement.body.data[0].quantity)).toBe(-1);

    const approveAgain = await request(app)
      .post(`/api/v1/stock-counts/${stockCountId}/approve`)
      .set(bearer(adminToken));
    expect(approveAgain.status).toBe(409);

    const editCompleted = await request(app)
      .patch(`/api/v1/stock-counts/${stockCountId}`)
      .set(bearer(adminToken))
      .send({ note: 'Too late' });
    expect(editCompleted.status).toBe(409);

    const cancelled = await request(app)
      .post('/api/v1/stock-counts')
      .set(bearer(adminToken))
      .send({ warehouseId: warehouseA2.id });
    expect(cancelled.status).toBe(201);

    const cancelResponse = await request(app)
      .post(`/api/v1/stock-counts/${cancelled.body.data.id}/cancel`)
      .set(bearer(adminToken));
    expect(cancelResponse.status).toBe(200);
    expect(cancelResponse.body.data.status).toBe('CANCELLED');
  });

  it('prevents negative stock when concurrent adjustments approve together', async () => {
    const first = await request(app)
      .post('/api/v1/stock-adjustments')
      .set(bearer(adminToken))
      .send({
        warehouseId: warehouseA1.id,
        reason: 'Concurrent count A',
        items: [{ productId: productA.id, countedQuantity: '1' }],
      });
    const second = await request(app)
      .post('/api/v1/stock-adjustments')
      .set(bearer(adminToken))
      .send({
        warehouseId: warehouseA1.id,
        reason: 'Concurrent count B',
        items: [{ productId: productA.id, countedQuantity: '1' }],
      });

    expect(first.status).toBe(201);
    expect(second.status).toBe(201);

    const results = await Promise.all([
      request(app)
        .post(`/api/v1/stock-adjustments/${first.body.data.id}/approve`)
        .set(bearer(adminToken)),
      request(app)
        .post(`/api/v1/stock-adjustments/${second.body.data.id}/approve`)
        .set(bearer(adminToken)),
    ]);

    expect(results.map((response) => response.status).sort()).toEqual([200, 409]);

    const inventory = await request(app)
      .get(`/api/v1/inventory?warehouseId=${warehouseA1.id}&productId=${productA.id}`)
      .set(bearer(adminToken));
    expect(num(inventory.body.data[0].quantity)).toBe(1);
  });

  it('enforces inventory authorization for stock keepers and cashiers', async () => {
    const keeperApprove = await request(app)
      .post(`/api/v1/stock-adjustments/${adjustmentId}/approve`)
      .set(bearer(stockKeeperToken));
    expect(keeperApprove.status).toBe(403);

    const keeperCreate = await request(app)
      .post('/api/v1/stock-adjustments')
      .set(bearer(stockKeeperToken))
      .send({
        warehouseId: warehouseA1.id,
        reason: 'Allowed draft',
        items: [{ productId: productB.id, countedQuantity: '9' }],
      });
    expect(keeperCreate.status).toBe(201);

    const keeperOrderApprove = await request(app)
      .post(`/api/v1/purchase-orders/${purchaseOrderId}/approve`)
      .set(bearer(stockKeeperToken));
    expect(keeperOrderApprove.status).toBe(403);

    const cashierInventory = await request(app).get('/api/v1/inventory').set(bearer(cashierToken));
    expect(cashierInventory.status).toBe(200);

    const cashierMovements = await request(app)
      .get('/api/v1/stock-movements')
      .set(bearer(cashierToken));
    expect(cashierMovements.status).toBe(403);

    const cashierAdjust = await request(app)
      .post('/api/v1/stock-adjustments')
      .set(bearer(cashierToken))
      .send({
        warehouseId: warehouseA1.id,
        reason: 'Nope',
        items: [{ productId: productB.id, countedQuantity: '1' }],
      });
    expect(cashierAdjust.status).toBe(403);
  });

  it('protects warehouses that have stock or history', async () => {
    const remove = await request(app)
      .delete(`/api/v1/warehouses/${warehouseA1.id}`)
      .set(bearer(adminToken));
    expect(remove.status).toBe(409);
    expect(remove.body.error.code).toBe('WAREHOUSE_IN_USE');
  });
});
