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

describeDb('Phase 3 POS operations API', () => {
  let adminToken = '';
  let cashierToken = '';
  let cashier2Token = '';
  let storeA: Ref;
  let storeB: Ref;
  let warehouseA: Ref;
  let registerA: Ref;
  let registerB: Ref;
  let productA: Ref;
  let productB: Ref;
  let customer: Ref;
  let discount: Ref;
  let shiftId = '';
  let saleId = '';
  let saleItemAId = '';
  let saleItemBId = '';
  let refundId = '';
  let heldSaleId = '';

  beforeAll(async () => {
    const login = await request(app).post('/api/v1/auth/login').send({
      email: 'admin@test.local',
      password: 'TestAdmin-2026!',
    });
    expect(login.status).toBe(200);
    adminToken = login.body.data.accessToken;

    const roles = await request(app).get('/api/v1/roles?limit=100').set(bearer(adminToken));
    const cashierRoleId = (roles.body.data as Ref[]).find((role) => role.code === 'CASHIER')!.id;

    const storeAResponse = await request(app)
      .post('/api/v1/stores')
      .set(bearer(adminToken))
      .send({ name: `POS Store A ${suffix}`, code: `POSA_${suffix}` });
    expect(storeAResponse.status).toBe(201);
    storeA = storeAResponse.body.data;

    const storeBResponse = await request(app)
      .post('/api/v1/stores')
      .set(bearer(adminToken))
      .send({ name: `POS Store B ${suffix}`, code: `POSB_${suffix}` });
    expect(storeBResponse.status).toBe(201);
    storeB = storeBResponse.body.data;

    const warehouseResponse = await request(app)
      .post('/api/v1/warehouses')
      .set(bearer(adminToken))
      .send({
        storeId: storeA.id,
        name: `POS Warehouse ${suffix}`,
        code: `POSWH_${suffix}`,
        isDefault: true,
      });
    expect(warehouseResponse.status).toBe(201);
    warehouseA = warehouseResponse.body.data;

    const units = await request(app).get('/api/v1/units?limit=100').set(bearer(adminToken));
    const unitId = (units.body.data as Ref[]).find((unit) => unit.code === 'PCS')!.id;

    const categoryResponse = await request(app)
      .post('/api/v1/categories')
      .set(bearer(adminToken))
      .send({ name: `POS Items ${suffix}`, code: `POSCAT_${suffix}` });
    expect(categoryResponse.status).toBe(201);

    const taxResponse = await request(app)
      .post('/api/v1/taxes')
      .set(bearer(adminToken))
      .send({
        name: `POS Tax ${suffix}`,
        code: `POSTAX_${suffix}`,
        rate: '10',
        type: 'PERCENTAGE',
      });
    expect(taxResponse.status).toBe(201);

    const productAResponse = await request(app)
      .post('/api/v1/products')
      .set(bearer(adminToken))
      .send({
        name: `POS Coffee ${suffix}`,
        sku: `POSCOF_${suffix}`,
        categoryId: categoryResponse.body.data.id,
        unitId,
        taxId: taxResponse.body.data.id,
        costPrice: '4.00',
        sellingPrice: '10.00',
      });
    expect(productAResponse.status).toBe(201);
    productA = productAResponse.body.data;

    const productBResponse = await request(app)
      .post('/api/v1/products')
      .set(bearer(adminToken))
      .send({
        name: `POS Cup ${suffix}`,
        sku: `POSCUP_${suffix}`,
        categoryId: categoryResponse.body.data.id,
        unitId,
        costPrice: '2.00',
        sellingPrice: '5.00',
      });
    expect(productBResponse.status).toBe(201);
    productB = productBResponse.body.data;

    const customerResponse = await request(app)
      .post('/api/v1/customers')
      .set(bearer(adminToken))
      .send({ name: `POS Customer ${suffix}`, code: `POSCUS_${suffix}` });
    expect(customerResponse.status).toBe(201);
    customer = customerResponse.body.data;

    const discountResponse = await request(app)
      .post('/api/v1/discounts')
      .set(bearer(adminToken))
      .send({
        name: `Ten Percent ${suffix}`,
        code: `TEN_${suffix}`,
        type: 'PERCENTAGE',
        value: '10',
        maxDiscountAmount: '5.00',
      });
    expect(discountResponse.status).toBe(201);
    discount = discountResponse.body.data;

    const registerResponse = await request(app)
      .post('/api/v1/registers')
      .set(bearer(adminToken))
      .send({ storeId: storeA.id, name: `Register A ${suffix}`, code: `REG_A_${suffix}` });
    expect(registerResponse.status).toBe(201);
    registerA = registerResponse.body.data;

    const registerBResponse = await request(app)
      .post('/api/v1/registers')
      .set(bearer(adminToken))
      .send({ storeId: storeB.id, name: `Register B ${suffix}`, code: `REG_B_${suffix}` });
    expect(registerBResponse.status).toBe(201);
    registerB = registerBResponse.body.data;

    for (const [index, username] of ['poscashier', 'poscashier2'].entries()) {
      const created = await request(app)
        .post('/api/v1/users')
        .set(bearer(adminToken))
        .send({
          name: `POS Cashier ${index + 1}`,
          username: `${username}_${suffix}`,
          email: `${username}_${suffix}@example.com`,
          password: 'PosCashier-2026!',
          roleIds: [cashierRoleId],
          storeIds: [storeA.id],
          defaultStoreId: storeA.id,
        });
      expect(created.status).toBe(201);

      const loggedIn = await request(app)
        .post('/api/v1/auth/login')
        .send({
          email: `${username}_${suffix}@example.com`,
          password: 'PosCashier-2026!',
        });
      expect(loggedIn.status).toBe(200);

      if (index === 0) {
        cashierToken = loggedIn.body.data.accessToken;
      } else {
        cashier2Token = loggedIn.body.data.accessToken;
      }
    }

    const adjustment = await request(app)
      .post('/api/v1/stock-adjustments')
      .set(bearer(adminToken))
      .send({
        warehouseId: warehouseA.id,
        reason: 'Opening POS stock',
        items: [
          { productId: productA.id, countedQuantity: '100' },
          { productId: productB.id, countedQuantity: '50' },
        ],
      });
    expect(adjustment.status).toBe(201);

    const approved = await request(app)
      .post(`/api/v1/stock-adjustments/${adjustment.body.data.id}/approve`)
      .set(bearer(adminToken));
    expect(approved.status).toBe(200);

    const footer = await request(app)
      .put(`/api/v1/settings/stores/${storeA.id}`)
      .set(bearer(adminToken))
      .send({ settings: { 'receipt.footer': 'Thank you for your visit' } });
    expect(footer.status).toBe(200);

    const shift = await request(app)
      .post('/api/v1/shifts/open')
      .set(bearer(cashierToken))
      .send({ registerId: registerA.id, openingCash: '100.00' });
    expect(shift.status).toBe(201);
    shiftId = shift.body.data.id;

    const cashIn = await request(app)
      .post('/api/v1/cash-transactions')
      .set(bearer(cashierToken))
      .send({ type: 'CASH_IN', amount: '20.00', reason: 'Float addition' });
    expect(cashIn.status).toBe(201);

    const cashOut = await request(app)
      .post('/api/v1/cash-transactions')
      .set(bearer(cashierToken))
      .send({ type: 'CASH_OUT', amount: '5.00', reason: 'Petty cash' });
    expect(cashOut.status).toBe(201);
  });

  it('manages registers and enforces register authorization', async () => {
    const list = await request(app).get('/api/v1/registers').set(bearer(adminToken));
    expect(list.status).toBe(200);
    expect(list.body.data.map((register: Ref) => register.id)).toContain(registerA.id);

    const cashierCreate = await request(app)
      .post('/api/v1/registers')
      .set(bearer(cashierToken))
      .send({ storeId: storeA.id, name: 'Nope', code: `NOPE_${suffix}` });
    expect(cashierCreate.status).toBe(403);

    const otherStore = await request(app)
      .get(`/api/v1/registers/${registerB.id}`)
      .set(bearer(cashierToken));
    expect(otherStore.status).toBe(403);

    const temporary = await request(app)
      .post('/api/v1/registers')
      .set(bearer(adminToken))
      .send({ storeId: storeA.id, name: 'Temporary', code: `REG_TMP_${suffix}` });
    expect(temporary.status).toBe(201);

    const removed = await request(app)
      .delete(`/api/v1/registers/${temporary.body.data.id}`)
      .set(bearer(adminToken));
    expect(removed.status).toBe(204);
  });

  it('opens a shift, records cash movements and prevents duplicate open shifts', async () => {
    const current = await request(app).get('/api/v1/shifts/current').set(bearer(cashierToken));
    expect(current.status).toBe(200);
    expect(current.body.data.id).toBe(shiftId);
    expect(num(current.body.data.expectedCash)).toBe(115);

    const duplicate = await request(app)
      .post('/api/v1/shifts/open')
      .set(bearer(adminToken))
      .send({ registerId: registerA.id, openingCash: '10.00' });
    expect(duplicate.status).toBe(409);
    expect(duplicate.body.error.code).toBe('SHIFT_ALREADY_OPEN');

    const transactions = await request(app)
      .get(`/api/v1/cash-transactions?shiftId=${shiftId}`)
      .set(bearer(cashierToken));
    expect(transactions.status).toBe(200);
    expect(transactions.body.data).toHaveLength(2);
  });

  it('completes a sale with tax, discount, split payments and inventory deduction', async () => {
    const payload = {
      storeId: storeA.id,
      registerId: registerA.id,
      customerId: customer.id,
      items: [
        { productId: productA.id, quantity: '2' },
        { productId: productB.id, quantity: '1' },
      ],
      payments: [
        { method: 'CASH', amount: '20.00' },
        { method: 'CARD', amount: '5.00' },
      ],
      discountCode: discount.code,
      idempotencyKey: `IDEM_${suffix}`,
    };

    const response = await request(app)
      .post('/api/v1/sales')
      .set(bearer(cashierToken))
      .send(payload);

    expect(response.status).toBe(201);
    saleId = response.body.data.id;
    expect(response.body.data.status).toBe('COMPLETED');
    expect(num(response.body.data.subtotal)).toBe(25);
    expect(num(response.body.data.discountAmount)).toBe(2.5);
    expect(num(response.body.data.taxAmount)).toBe(1.8);
    expect(num(response.body.data.totalAmount)).toBe(24.3);
    expect(num(response.body.data.paidAmount)).toBe(25);
    expect(num(response.body.data.changeAmount)).toBe(0.7);
    expect(response.body.data.payments).toHaveLength(2);
    expect(response.body.data.items).toHaveLength(2);

    const lineA = response.body.data.items.find(
      (item: { productId: string }) => item.productId === productA.id,
    );
    const lineB = response.body.data.items.find(
      (item: { productId: string }) => item.productId === productB.id,
    );
    saleItemAId = lineA.id;
    saleItemBId = lineB.id;
    expect(num(lineA.lineTotal)).toBe(19.8);
    expect(num(lineA.taxAmount)).toBe(1.8);
    expect(num(lineB.lineTotal)).toBe(4.5);

    const retry = await request(app).post('/api/v1/sales').set(bearer(cashierToken)).send(payload);
    expect(retry.status).toBe(200);
    expect(retry.body.data.id).toBe(saleId);

    const inventoryA = await request(app)
      .get(`/api/v1/inventory?warehouseId=${warehouseA.id}&productId=${productA.id}`)
      .set(bearer(adminToken));
    const inventoryB = await request(app)
      .get(`/api/v1/inventory?warehouseId=${warehouseA.id}&productId=${productB.id}`)
      .set(bearer(adminToken));
    expect(num(inventoryA.body.data[0].quantity)).toBe(98);
    expect(num(inventoryB.body.data[0].quantity)).toBe(49);

    const movements = await request(app)
      .get(`/api/v1/stock-movements?referenceType=SALE&referenceId=${saleId}`)
      .set(bearer(adminToken));
    expect(movements.status).toBe(200);
    expect(movements.body.data).toHaveLength(2);
    expect(
      movements.body.data.every((movement: { type: string }) => movement.type === 'SALE'),
    ).toBe(true);

    const receipt = await request(app).get(`/api/v1/receipts/${saleId}`).set(bearer(cashierToken));
    expect(receipt.status).toBe(200);
    expect(receipt.body.data.footer).toBe('Thank you for your visit');
    expect(receipt.body.data.payments).toHaveLength(2);
    expect(receipt.body.data.customer.id).toBe(customer.id);

    const reprint = await request(app)
      .get(`/api/v1/receipts/${saleId}?reprint=true`)
      .set(bearer(cashierToken));
    expect(reprint.status).toBe(200);

    const detail = await request(app).get(`/api/v1/sales/${saleId}`).set(bearer(cashierToken));
    expect(detail.status).toBe(200);
    expect(detail.body.data.status).toBe('COMPLETED');
  });

  it('rejects insufficient stock, underpayment, unconfirmed QR and invalid change', async () => {
    const insufficient = await request(app)
      .post('/api/v1/sales')
      .set(bearer(cashierToken))
      .send({
        storeId: storeA.id,
        registerId: registerA.id,
        items: [{ productId: productA.id, quantity: '9999' }],
        payments: [{ method: 'CASH', amount: '99999.00' }],
      });
    expect(insufficient.status).toBe(409);
    expect(insufficient.body.error.code).toBe('INSUFFICIENT_STOCK');

    const underpaid = await request(app)
      .post('/api/v1/sales')
      .set(bearer(cashierToken))
      .send({
        storeId: storeA.id,
        registerId: registerA.id,
        items: [{ productId: productB.id, quantity: '1' }],
        payments: [{ method: 'CASH', amount: '1.00' }],
      });
    expect(underpaid.status).toBe(400);
    expect(underpaid.body.error.code).toBe('INSUFFICIENT_PAYMENT');

    const unconfirmedQr = await request(app)
      .post('/api/v1/sales')
      .set(bearer(cashierToken))
      .send({
        storeId: storeA.id,
        registerId: registerA.id,
        items: [{ productId: productB.id, quantity: '1' }],
        payments: [{ method: 'QR_PAYMENT', amount: '5.00', referenceNumber: 'QR-1' }],
      });
    expect(unconfirmedQr.status).toBe(400);
    expect(unconfirmedQr.body.error.code).toBe('PAYMENT_NOT_CONFIRMED');

    const invalidChange = await request(app)
      .post('/api/v1/sales')
      .set(bearer(cashierToken))
      .send({
        storeId: storeA.id,
        registerId: registerA.id,
        items: [{ productId: productB.id, quantity: '1' }],
        payments: [{ method: 'CARD', amount: '10.00' }],
      });
    expect(invalidChange.status).toBe(400);
    expect(invalidChange.body.error.code).toBe('INVALID_CHANGE');

    const inventory = await request(app)
      .get(`/api/v1/inventory?warehouseId=${warehouseA.id}&productId=${productA.id}`)
      .set(bearer(adminToken));
    expect(num(inventory.body.data[0].quantity)).toBe(98);
  });

  it('manages discounts and enforces discount permissions', async () => {
    const cashierCreate = await request(app)
      .post('/api/v1/discounts')
      .set(bearer(cashierToken))
      .send({
        name: 'Nope',
        code: `NOPE_${suffix}`,
        type: 'PERCENTAGE',
        value: '5',
      });
    expect(cashierCreate.status).toBe(403);

    const minimum = await request(app)
      .post('/api/v1/discounts')
      .set(bearer(adminToken))
      .send({
        name: `Large Purchase ${suffix}`,
        code: `LARGE_${suffix}`,
        type: 'FIXED',
        value: '5',
        minPurchaseAmount: '1000.00',
      });
    expect(minimum.status).toBe(201);

    const notMet = await request(app)
      .post('/api/v1/sales')
      .set(bearer(cashierToken))
      .send({
        storeId: storeA.id,
        registerId: registerA.id,
        items: [{ productId: productB.id, quantity: '1' }],
        payments: [{ method: 'CASH', amount: '5.00' }],
        discountCode: minimum.body.data.code,
      });
    expect(notMet.status).toBe(400);
    expect(notMet.body.error.code).toBe('DISCOUNT_MINIMUM_NOT_MET');

    const list = await request(app).get('/api/v1/discounts').set(bearer(cashierToken));
    expect(list.status).toBe(200);
  });

  it('supports partial and full refunds with payment and stock updates', async () => {
    const partial = await request(app)
      .post('/api/v1/refunds')
      .set(bearer(cashierToken))
      .send({
        saleId,
        reason: 'Customer changed mind',
        paymentMethod: 'CASH',
        items: [{ saleItemId: saleItemAId, quantity: '1' }],
      });
    expect(partial.status).toBe(201);
    refundId = partial.body.data.id;
    expect(num(partial.body.data.refundAmount)).toBe(9.9);

    const cashierComplete = await request(app)
      .post(`/api/v1/refunds/${refundId}/complete`)
      .set(bearer(cashierToken));
    expect(cashierComplete.status).toBe(403);

    const completed = await request(app)
      .post(`/api/v1/refunds/${refundId}/complete`)
      .set(bearer(adminToken));
    expect(completed.status).toBe(200);
    expect(completed.body.data.status).toBe('COMPLETED');

    const saleAfterPartial = await request(app)
      .get(`/api/v1/sales/${saleId}`)
      .set(bearer(adminToken));
    expect(saleAfterPartial.body.data.status).toBe('PARTIALLY_REFUNDED');

    const inventoryAfterPartial = await request(app)
      .get(`/api/v1/inventory?warehouseId=${warehouseA.id}&productId=${productA.id}`)
      .set(bearer(adminToken));
    expect(num(inventoryAfterPartial.body.data[0].quantity)).toBe(99);

    const duplicateComplete = await request(app)
      .post(`/api/v1/refunds/${refundId}/complete`)
      .set(bearer(adminToken));
    expect(duplicateComplete.status).toBe(409);

    const overRefund = await request(app)
      .post('/api/v1/refunds')
      .set(bearer(cashierToken))
      .send({
        saleId,
        reason: 'Too many',
        paymentMethod: 'CASH',
        items: [{ saleItemId: saleItemAId, quantity: '2' }],
      });
    expect(overRefund.status).toBe(400);
    expect(overRefund.body.error.code).toBe('OVER_REFUND');

    const full = await request(app)
      .post('/api/v1/refunds')
      .set(bearer(cashierToken))
      .send({
        saleId,
        reason: 'Full return',
        paymentMethod: 'CASH',
        items: [
          { saleItemId: saleItemAId, quantity: '1' },
          { saleItemId: saleItemBId, quantity: '1' },
        ],
      });
    expect(full.status).toBe(201);

    const fullCompleted = await request(app)
      .post(`/api/v1/refunds/${full.body.data.id}/complete`)
      .set(bearer(adminToken));
    expect(fullCompleted.status).toBe(200);

    const saleAfterFull = await request(app).get(`/api/v1/sales/${saleId}`).set(bearer(adminToken));
    expect(saleAfterFull.body.data.status).toBe('REFUNDED');

    const inventoryAfterFull = await request(app)
      .get(`/api/v1/inventory?warehouseId=${warehouseA.id}`)
      .set(bearer(adminToken));
    const stockA = inventoryAfterFull.body.data.find(
      (row: { productId: string }) => row.productId === productA.id,
    );
    const stockB = inventoryAfterFull.body.data.find(
      (row: { productId: string }) => row.productId === productB.id,
    );
    expect(num(stockA.quantity)).toBe(100);
    expect(num(stockB.quantity)).toBe(50);
  });

  it('does not restore stock for damaged returns', async () => {
    const sale = await request(app)
      .post('/api/v1/sales')
      .set(bearer(cashierToken))
      .send({
        storeId: storeA.id,
        registerId: registerA.id,
        items: [{ productId: productB.id, quantity: '1' }],
        payments: [{ method: 'CASH', amount: '5.00' }],
      });
    expect(sale.status).toBe(201);

    const saleItem = sale.body.data.items[0];

    const refund = await request(app)
      .post('/api/v1/refunds')
      .set(bearer(cashierToken))
      .send({
        saleId: sale.body.data.id,
        reason: 'Damaged product',
        paymentMethod: 'CASH',
        items: [{ saleItemId: saleItem.id, quantity: '1', restock: false }],
      });
    expect(refund.status).toBe(201);

    const completed = await request(app)
      .post(`/api/v1/refunds/${refund.body.data.id}/complete`)
      .set(bearer(adminToken));
    expect(completed.status).toBe(200);

    const inventory = await request(app)
      .get(`/api/v1/inventory?warehouseId=${warehouseA.id}&productId=${productB.id}`)
      .set(bearer(adminToken));
    expect(num(inventory.body.data[0].quantity)).toBe(49);
  });

  it('voids a completed sale and restores stock', async () => {
    const sale = await request(app)
      .post('/api/v1/sales')
      .set(bearer(cashierToken))
      .send({
        storeId: storeA.id,
        registerId: registerA.id,
        items: [{ productId: productB.id, quantity: '2' }],
        payments: [{ method: 'CASH', amount: '9.00' }],
        discountAmount: '1.00',
      });
    expect(sale.status).toBe(201);
    expect(num(sale.body.data.totalAmount)).toBe(9);

    const cashierVoid = await request(app)
      .post(`/api/v1/sales/${sale.body.data.id}/void`)
      .set(bearer(cashierToken))
      .send({ reason: 'Cashier should not void' });
    expect(cashierVoid.status).toBe(403);

    const voided = await request(app)
      .post(`/api/v1/sales/${sale.body.data.id}/void`)
      .set(bearer(adminToken))
      .send({ reason: 'Customer cancelled' });
    expect(voided.status).toBe(200);
    expect(voided.body.data.status).toBe('VOIDED');
    expect(voided.body.data.voidReason).toBe('Customer cancelled');

    const inventory = await request(app)
      .get(`/api/v1/inventory?warehouseId=${warehouseA.id}&productId=${productB.id}`)
      .set(bearer(adminToken));
    expect(num(inventory.body.data[0].quantity)).toBe(49);

    const movements = await request(app)
      .get(`/api/v1/stock-movements?referenceType=SALE_VOID&referenceId=${sale.body.data.id}`)
      .set(bearer(adminToken));
    expect(movements.body.data).toHaveLength(1);
    expect(movements.body.data[0].type).toBe('SALE_RETURN');

    const duplicate = await request(app)
      .post(`/api/v1/sales/${sale.body.data.id}/void`)
      .set(bearer(adminToken))
      .send({ reason: 'Again' });
    expect(duplicate.status).toBe(409);
  });

  it('holds, edits, resumes and protects held sales', async () => {
    const created = await request(app)
      .post('/api/v1/held-sales')
      .set(bearer(cashierToken))
      .send({
        storeId: storeA.id,
        registerId: registerA.id,
        customerId: customer.id,
        note: 'Hold one',
        items: [{ productId: productA.id, quantity: '1' }],
      });
    expect(created.status).toBe(201);
    heldSaleId = created.body.data.id;
    expect(created.body.data.status).toBe('ON_HOLD');

    const otherCashier = await request(app)
      .get(`/api/v1/held-sales/${heldSaleId}`)
      .set(bearer(cashier2Token));
    expect(otherCashier.status).toBe(403);

    const adminView = await request(app)
      .get(`/api/v1/held-sales/${heldSaleId}`)
      .set(bearer(adminToken));
    expect(adminView.status).toBe(200);

    const otherList = await request(app).get('/api/v1/held-sales').set(bearer(cashier2Token));
    expect(otherList.status).toBe(200);
    expect(otherList.body.data.map((held: Ref) => held.id)).not.toContain(heldSaleId);

    const updated = await request(app)
      .patch(`/api/v1/held-sales/${heldSaleId}`)
      .set(bearer(cashierToken))
      .send({ note: 'Hold one edited', items: [{ productId: productB.id, quantity: '2' }] });
    expect(updated.status).toBe(200);

    const resumed = await request(app)
      .post(`/api/v1/held-sales/${heldSaleId}/resume`)
      .set(bearer(cashierToken));
    expect(resumed.status).toBe(200);
    expect(resumed.body.data.status).toBe('RESUMED');

    const cancelled = await request(app)
      .post('/api/v1/held-sales')
      .set(bearer(cashierToken))
      .send({
        storeId: storeA.id,
        registerId: registerA.id,
        items: [{ productId: productA.id, quantity: '1' }],
      });
    expect(cancelled.status).toBe(201);

    const cancelResponse = await request(app)
      .post(`/api/v1/held-sales/${cancelled.body.data.id}/cancel`)
      .set(bearer(cashierToken));
    expect(cancelResponse.status).toBe(200);
    expect(cancelResponse.body.data.status).toBe('CANCELLED');

    const inventory = await request(app)
      .get(`/api/v1/inventory?warehouseId=${warehouseA.id}&productId=${productA.id}`)
      .set(bearer(adminToken));
    expect(num(inventory.body.data[0].quantity)).toBe(100);
  });

  it('prevents concurrent overselling during checkout', async () => {
    const payload = {
      storeId: storeA.id,
      registerId: registerA.id,
      items: [{ productId: productB.id, quantity: '30' }],
      payments: [{ method: 'CASH', amount: '150.00' }],
    };

    const responses = await Promise.all([
      request(app).post('/api/v1/sales').set(bearer(cashierToken)).send(payload),
      request(app).post('/api/v1/sales').set(bearer(cashierToken)).send(payload),
    ]);

    expect(responses.map((response) => response.status).sort()).toEqual([201, 409]);

    const successful = responses.find((response) => response.status === 201)!;
    const failed = responses.find((response) => response.status === 409)!;
    expect(failed.body.error.code).toBe('INSUFFICIENT_STOCK');

    const voided = await request(app)
      .post(`/api/v1/sales/${successful.body.data.id}/void`)
      .set(bearer(adminToken))
      .send({ reason: 'Concurrency test cleanup' });
    expect(voided.status).toBe(200);

    const inventory = await request(app)
      .get(`/api/v1/inventory?warehouseId=${warehouseA.id}&productId=${productB.id}`)
      .set(bearer(adminToken));
    expect(num(inventory.body.data[0].quantity)).toBe(49);
  });

  it('closes the shift with server-calculated expected cash', async () => {
    const current = await request(app).get('/api/v1/shifts/current').set(bearer(cashierToken));
    expect(current.status).toBe(200);
    expect(num(current.body.data.expectedCash)).toBe(110);

    const closed = await request(app)
      .post(`/api/v1/shifts/${shiftId}/close`)
      .set(bearer(cashierToken))
      .send({ actualCash: '110.00' });
    expect(closed.status).toBe(200);
    expect(closed.body.data.status).toBe('CLOSED');
    expect(num(closed.body.data.expectedCash)).toBe(110);
    expect(num(closed.body.data.actualCash)).toBe(110);
    expect(num(closed.body.data.cashDifference)).toBe(0);

    const duplicate = await request(app)
      .post(`/api/v1/shifts/${shiftId}/close`)
      .set(bearer(cashierToken))
      .send({ actualCash: '110.00' });
    expect(duplicate.status).toBe(409);

    const noCurrent = await request(app).get('/api/v1/shifts/current').set(bearer(cashierToken));
    expect(noCurrent.status).toBe(404);

    const saleAfterClose = await request(app)
      .post('/api/v1/sales')
      .set(bearer(cashierToken))
      .send({
        storeId: storeA.id,
        registerId: registerA.id,
        items: [{ productId: productB.id, quantity: '1' }],
        payments: [{ method: 'CASH', amount: '5.00' }],
      });
    expect(saleAfterClose.status).toBe(409);
    expect(saleAfterClose.body.error.code).toBe('NO_OPEN_SHIFT');

    const removeRegister = await request(app)
      .delete(`/api/v1/registers/${registerA.id}`)
      .set(bearer(adminToken));
    expect(removeRegister.status).toBe(409);
    expect(removeRegister.body.error.code).toBe('REGISTER_IN_USE');
  });
});
