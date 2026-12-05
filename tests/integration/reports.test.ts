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

describeDb('Phase 4 reports and financial management API', () => {
  let adminToken = '';
  let cashierToken = '';
  let noReportToken = '';
  let storeId = '';
  let otherStoreId = '';
  let warehouseId = '';
  let registerId = '';
  let categoryId = '';
  let expenseCategoryId = '';
  let mainExpenseId = '';
  let secondaryExpenseId = '';
  let productAId = '';
  let productBId = '';
  let saleItemAId = '';
  let reportDate = '';

  beforeAll(async () => {
    const login = await request(app).post('/api/v1/auth/login').send({
      email: 'admin@test.local',
      password: 'TestAdmin-2026!',
    });
    expect(login.status).toBe(200);
    adminToken = login.body.data.accessToken;

    const roles = await request(app).get('/api/v1/roles?limit=100').set(bearer(adminToken));
    const cashierRoleId = (roles.body.data as Ref[]).find((role) => role.code === 'CASHIER')!.id;

    const storeResponse = await request(app)
      .post('/api/v1/stores')
      .set(bearer(adminToken))
      .send({ name: `Reports Store ${suffix}`, code: `RPT_${suffix}` });
    expect(storeResponse.status).toBe(201);
    storeId = storeResponse.body.data.id;

    const otherStoreResponse = await request(app)
      .post('/api/v1/stores')
      .set(bearer(adminToken))
      .send({ name: `Reports Other ${suffix}`, code: `RPTO_${suffix}` });
    expect(otherStoreResponse.status).toBe(201);
    otherStoreId = otherStoreResponse.body.data.id;

    const warehouseResponse = await request(app)
      .post('/api/v1/warehouses')
      .set(bearer(adminToken))
      .send({
        storeId,
        name: `Reports Warehouse ${suffix}`,
        code: `RPTWH_${suffix}`,
        isDefault: true,
      });
    expect(warehouseResponse.status).toBe(201);
    warehouseId = warehouseResponse.body.data.id;

    const units = await request(app).get('/api/v1/units?limit=100').set(bearer(adminToken));
    const unitId = (units.body.data as Ref[]).find((unit) => unit.code === 'PCS')!.id;

    const categoryResponse = await request(app)
      .post('/api/v1/categories')
      .set(bearer(adminToken))
      .send({ name: `Reports Category ${suffix}`, code: `RPTCAT_${suffix}` });
    expect(categoryResponse.status).toBe(201);
    categoryId = categoryResponse.body.data.id;

    const taxResponse = await request(app)
      .post('/api/v1/taxes')
      .set(bearer(adminToken))
      .send({
        name: `Reports Tax ${suffix}`,
        code: `RPTTAX_${suffix}`,
        rate: '10',
        type: 'PERCENTAGE',
      });
    expect(taxResponse.status).toBe(201);

    const productAResponse = await request(app)
      .post('/api/v1/products')
      .set(bearer(adminToken))
      .send({
        name: `Reports Product A ${suffix}`,
        sku: `RPTA_${suffix}`,
        categoryId,
        unitId,
        taxId: taxResponse.body.data.id,
        costPrice: '8.00',
        sellingPrice: '20.00',
      });
    expect(productAResponse.status).toBe(201);
    productAId = productAResponse.body.data.id;

    const productBResponse = await request(app)
      .post('/api/v1/products')
      .set(bearer(adminToken))
      .send({
        name: `Reports Product B ${suffix}`,
        sku: `RPTB_${suffix}`,
        categoryId,
        unitId,
        costPrice: '4.00',
        sellingPrice: '10.00',
      });
    expect(productBResponse.status).toBe(201);
    productBId = productBResponse.body.data.id;

    const registerResponse = await request(app)
      .post('/api/v1/registers')
      .set(bearer(adminToken))
      .send({ storeId, name: `Reports Register ${suffix}`, code: `RPTREG_${suffix}` });
    expect(registerResponse.status).toBe(201);
    registerId = registerResponse.body.data.id;

    const cashierCreate = await request(app)
      .post('/api/v1/users')
      .set(bearer(adminToken))
      .send({
        name: 'Reports Cashier',
        username: `rptcashier_${suffix}`,
        email: `rptcashier_${suffix}@example.com`,
        password: 'ReportsCashier-2026!',
        roleIds: [cashierRoleId],
        storeIds: [storeId],
        defaultStoreId: storeId,
      });
    expect(cashierCreate.status).toBe(201);

    const cashierLogin = await request(app)
      .post('/api/v1/auth/login')
      .send({
        email: `rptcashier_${suffix}@example.com`,
        password: 'ReportsCashier-2026!',
      });
    expect(cashierLogin.status).toBe(200);
    cashierToken = cashierLogin.body.data.accessToken;

    const noReportRole = await request(app)
      .post('/api/v1/roles')
      .set(bearer(adminToken))
      .send({ name: `No Reports ${suffix}`, code: `NORPT_${suffix}` });
    expect(noReportRole.status).toBe(201);

    const noReportUser = await request(app)
      .post('/api/v1/users')
      .set(bearer(adminToken))
      .send({
        name: 'No Reports User',
        username: `norpt_${suffix}`,
        email: `norpt_${suffix}@example.com`,
        password: 'NoReportsUser-2026!',
        roleIds: [noReportRole.body.data.id],
        storeIds: [storeId],
        defaultStoreId: storeId,
      });
    expect(noReportUser.status).toBe(201);

    const noReportLogin = await request(app)
      .post('/api/v1/auth/login')
      .send({
        email: `norpt_${suffix}@example.com`,
        password: 'NoReportsUser-2026!',
      });
    expect(noReportLogin.status).toBe(200);
    noReportToken = noReportLogin.body.data.accessToken;

    const adjustment = await request(app)
      .post('/api/v1/stock-adjustments')
      .set(bearer(adminToken))
      .send({
        warehouseId,
        reason: 'Opening report stock',
        items: [
          { productId: productAId, countedQuantity: '100' },
          { productId: productBId, countedQuantity: '100' },
        ],
      });
    expect(adjustment.status).toBe(201);

    const approved = await request(app)
      .post(`/api/v1/stock-adjustments/${adjustment.body.data.id}/approve`)
      .set(bearer(adminToken));
    expect(approved.status).toBe(200);

    const timezone = await request(app)
      .put(`/api/v1/settings/stores/${storeId}`)
      .set(bearer(adminToken))
      .send({ settings: { 'app.timezone': 'UTC' } });
    expect(timezone.status).toBe(200);

    const shift = await request(app)
      .post('/api/v1/shifts/open')
      .set(bearer(cashierToken))
      .send({ registerId, openingCash: '100.00' });
    expect(shift.status).toBe(201);

    const discountResponse = await request(app)
      .post('/api/v1/discounts')
      .set(bearer(adminToken))
      .send({
        name: `Reports Discount ${suffix}`,
        code: `RPT10_${suffix}`,
        type: 'PERCENTAGE',
        value: '10',
        maxDiscountAmount: '5.00',
      });
    expect(discountResponse.status).toBe(201);

    const saleOne = await request(app)
      .post('/api/v1/sales')
      .set(bearer(cashierToken))
      .send({
        storeId,
        registerId,
        items: [
          { productId: productAId, quantity: '2' },
          { productId: productBId, quantity: '1' },
        ],
        payments: [{ method: 'CASH', amount: '50.00' }],
        discountCode: discountResponse.body.data.code,
      });
    expect(saleOne.status).toBe(201);
    reportDate = saleOne.body.data.soldAt.slice(0, 10);
    saleItemAId = saleOne.body.data.items.find(
      (item: { productId: string }) => item.productId === productAId,
    ).id;

    const saleTwo = await request(app)
      .post('/api/v1/sales')
      .set(bearer(cashierToken))
      .send({
        storeId,
        registerId,
        items: [{ productId: productBId, quantity: '2' }],
        payments: [{ method: 'CASH', amount: '20.00' }],
      });
    expect(saleTwo.status).toBe(201);

    const refund = await request(app)
      .post('/api/v1/refunds')
      .set(bearer(cashierToken))
      .send({
        saleId: saleOne.body.data.id,
        reason: 'Partial return',
        paymentMethod: 'CASH',
        items: [{ saleItemId: saleItemAId, quantity: '1' }],
      });
    expect(refund.status).toBe(201);

    const refundComplete = await request(app)
      .post(`/api/v1/refunds/${refund.body.data.id}/complete`)
      .set(bearer(adminToken));
    expect(refundComplete.status).toBe(200);

    const saleThree = await request(app)
      .post('/api/v1/sales')
      .set(bearer(cashierToken))
      .send({
        storeId,
        registerId,
        items: [{ productId: productBId, quantity: '1' }],
        payments: [{ method: 'CASH', amount: '10.00' }],
      });
    expect(saleThree.status).toBe(201);

    const voided = await request(app)
      .post(`/api/v1/sales/${saleThree.body.data.id}/void`)
      .set(bearer(adminToken))
      .send({ reason: 'Void test' });
    expect(voided.status).toBe(200);

    const cashIn = await request(app)
      .post('/api/v1/cash-transactions')
      .set(bearer(cashierToken))
      .send({ type: 'CASH_IN', amount: '10.00', reason: 'Float' });
    expect(cashIn.status).toBe(201);

    const cashOut = await request(app)
      .post('/api/v1/cash-transactions')
      .set(bearer(cashierToken))
      .send({ type: 'CASH_OUT', amount: '5.00', reason: 'Petty cash' });
    expect(cashOut.status).toBe(201);

    const current = await request(app).get('/api/v1/shifts/current').set(bearer(cashierToken));
    expect(current.status).toBe(200);
    expect(num(current.body.data.expectedCash)).toBe(153.8);

    const closed = await request(app)
      .post(`/api/v1/shifts/${current.body.data.id}/close`)
      .set(bearer(cashierToken))
      .send({ actualCash: '153.80' });
    expect(closed.status).toBe(200);

    const expenseCategory = await request(app)
      .post('/api/v1/expense-categories')
      .set(bearer(adminToken))
      .send({ name: `Rent ${suffix}`, code: `RENT_${suffix}` });
    expect(expenseCategory.status).toBe(201);
    expenseCategoryId = expenseCategory.body.data.id;

    const mainExpense = await request(app).post('/api/v1/expenses').set(bearer(adminToken)).send({
      storeId,
      categoryId: expenseCategoryId,
      paymentMethod: 'CASH',
      expenseDate: reportDate,
      description: 'Monthly rent',
      amount: '10.00',
    });
    expect(mainExpense.status).toBe(201);
    mainExpenseId = mainExpense.body.data.id;

    const secondaryExpense = await request(app)
      .post('/api/v1/expenses')
      .set(bearer(adminToken))
      .send({
        storeId,
        categoryId: expenseCategoryId,
        paymentMethod: 'CARD',
        expenseDate: reportDate,
        description: 'Temporary expense',
        amount: '5.00',
      });
    expect(secondaryExpense.status).toBe(201);
    secondaryExpenseId = secondaryExpense.body.data.id;
  });

  it('returns sales, profit, payment and refund report totals', async () => {
    const sales = await request(app)
      .get(`/api/v1/reports/sales?storeId=${storeId}&from=${reportDate}&to=${reportDate}`)
      .set(bearer(adminToken));
    expect(sales.status).toBe(200);
    expect(num(sales.body.data.grossSales)).toBe(68.6);
    expect(sales.body.data.transactionCount).toBe(2);
    expect(num(sales.body.data.discounts)).toBe(5);
    expect(num(sales.body.data.taxes)).toBe(3.6);
    expect(num(sales.body.data.refunds)).toBe(19.8);
    expect(num(sales.body.data.netSales)).toBe(48.8);

    const profit = await request(app)
      .get(`/api/v1/reports/profit?storeId=${storeId}&from=${reportDate}&to=${reportDate}`)
      .set(bearer(adminToken));
    expect(profit.status).toBe(200);
    expect(num(profit.body.data.grossRevenue)).toBe(68.6);
    expect(num(profit.body.data.refunds)).toBe(19.8);
    expect(num(profit.body.data.taxes)).toBe(1.8);
    expect(num(profit.body.data.revenueExcludingTax)).toBe(47);
    expect(num(profit.body.data.cogs)).toBe(20);
    expect(num(profit.body.data.grossProfit)).toBe(27);

    const payments = await request(app)
      .get(`/api/v1/reports/payments?storeId=${storeId}&from=${reportDate}&to=${reportDate}`)
      .set(bearer(adminToken));
    expect(payments.status).toBe(200);
    const cash = payments.body.data.data.find((row: { method: string }) => row.method === 'CASH');
    expect(num(cash.payments)).toBe(70);
    expect(cash.paymentCount).toBe(2);
    expect(num(cash.refunds)).toBe(19.8);
    expect(num(cash.net)).toBe(50.2);

    const refunds = await request(app)
      .get(`/api/v1/reports/refunds?storeId=${storeId}&from=${reportDate}&to=${reportDate}`)
      .set(bearer(adminToken));
    expect(refunds.status).toBe(200);
    expect(num(refunds.body.data.refunds)).toBe(19.8);
    expect(refunds.body.data.refundCount).toBe(1);
    expect(refunds.body.data.byReason[0].reason).toBe('Partial return');
    expect(refunds.body.data.byProduct[0].productId).toBe(productAId);
    expect(num(refunds.body.data.byProduct[0].quantity)).toBe(1);
  });

  it('returns product, category and daily sales reports', async () => {
    const products = await request(app)
      .get(`/api/v1/reports/products?storeId=${storeId}&from=${reportDate}&to=${reportDate}`)
      .set(bearer(adminToken));
    expect(products.status).toBe(200);

    const productA = products.body.data.find(
      (row: { productId: string }) => row.productId === productAId,
    );
    const productB = products.body.data.find(
      (row: { productId: string }) => row.productId === productBId,
    );
    expect(num(productA.quantitySold)).toBe(2);
    expect(num(productA.netQuantity)).toBe(1);
    expect(num(productA.grossRevenue)).toBe(39.6);
    expect(num(productA.netRevenue)).toBe(19.8);
    expect(num(productA.cogs)).toBe(8);
    expect(num(productA.grossProfit)).toBe(10);
    expect(num(productB.quantitySold)).toBe(3);
    expect(num(productB.netRevenue)).toBe(29);
    expect(num(productB.grossProfit)).toBe(17);

    const categories = await request(app)
      .get(`/api/v1/reports/categories?storeId=${storeId}&from=${reportDate}&to=${reportDate}`)
      .set(bearer(adminToken));
    expect(categories.status).toBe(200);
    expect(categories.body.data.data[0].categoryId).toBe(categoryId);
    expect(num(categories.body.data.data[0].grossRevenue)).toBe(68.6);
    expect(num(categories.body.data.data[0].netRevenue)).toBe(48.8);
    expect(num(categories.body.data.data[0].cogs)).toBe(20);
    expect(num(categories.body.data.data[0].grossProfit)).toBe(27);

    const daily = await request(app)
      .get(`/api/v1/reports/daily-sales?storeId=${storeId}&from=${reportDate}&to=${reportDate}`)
      .set(bearer(adminToken));
    expect(daily.status).toBe(200);
    const day = daily.body.data.data[0];
    expect(day.date).toBe(reportDate);
    expect(day.transactions).toBe(2);
    expect(num(day.grossSales)).toBe(68.6);
    expect(num(day.refunds)).toBe(19.8);
    expect(num(day.netSales)).toBe(48.8);
  });

  it('returns inventory and stock movement reports', async () => {
    const inventory = await request(app)
      .get(`/api/v1/reports/inventory?storeId=${storeId}`)
      .set(bearer(adminToken));
    expect(inventory.status).toBe(200);

    const stockA = inventory.body.data.find(
      (row: { product: { id: string } }) => row.product.id === productAId,
    );
    const stockB = inventory.body.data.find(
      (row: { product: { id: string } }) => row.product.id === productBId,
    );
    expect(num(stockA.quantity)).toBe(99);
    expect(num(stockB.quantity)).toBe(97);
    expect(num(inventory.body.summary.totalValue)).toBe(1180);
    expect(num(inventory.body.summary.totalQuantity)).toBe(196);
    expect(inventory.body.summary.lowStockCount).toBe(0);

    const movements = await request(app)
      .get(`/api/v1/reports/stock-movements?storeId=${storeId}&from=${reportDate}&to=${reportDate}`)
      .set(bearer(adminToken));
    expect(movements.status).toBe(200);
    expect(num(movements.body.data.totals.sold)).toBe(6);
    expect(num(movements.body.data.totals.saleReturns)).toBe(2);
    expect(num(movements.body.data.totals.adjustmentIn)).toBe(200);
    expect(num(movements.body.data.totals.netChange)).toBe(196);
  });

  it('returns cashier performance and daily financial summaries', async () => {
    const cashiers = await request(app)
      .get(`/api/v1/reports/cashiers?storeId=${storeId}&from=${reportDate}&to=${reportDate}`)
      .set(bearer(adminToken));
    expect(cashiers.status).toBe(200);
    const cashier = cashiers.body.data.data[0];
    expect(cashier.transactions).toBe(2);
    expect(num(cashier.grossSales)).toBe(68.6);
    expect(num(cashier.cashReceived)).toBe(70);
    expect(num(cashier.cashChange)).toBe(1.4);
    expect(num(cashier.cashRefunds)).toBe(19.8);
    expect(num(cashier.netCash)).toBe(48.8);
    expect(num(cashier.refunds)).toBe(19.8);
    expect(cashier.shiftCount).toBe(1);
    expect(num(cashier.expectedCash)).toBe(153.8);
    expect(num(cashier.actualCash)).toBe(153.8);
    expect(num(cashier.cashDifference)).toBe(0);

    const financial = await request(app)
      .get(
        `/api/v1/reports/financial-summary?storeId=${storeId}&from=${reportDate}&to=${reportDate}`,
      )
      .set(bearer(adminToken));
    expect(financial.status).toBe(200);
    expect(num(financial.body.data.grossSales)).toBe(68.6);
    expect(num(financial.body.data.netSales)).toBe(48.8);
    expect(num(financial.body.data.refunds)).toBe(19.8);
    expect(num(financial.body.data.cogs)).toBe(20);
    expect(num(financial.body.data.grossProfit)).toBe(27);
    expect(num(financial.body.data.expenses)).toBe(15);
    expect(num(financial.body.data.netProfit)).toBe(12);

    const dailySummary = await request(app)
      .get(`/api/v1/reports/daily-summary?storeId=${storeId}&from=${reportDate}&to=${reportDate}`)
      .set(bearer(adminToken));
    expect(dailySummary.status).toBe(200);
    const summary = dailySummary.body.data.data[0];
    expect(summary.date).toBe(reportDate);
    expect(num(summary.totalSales)).toBe(68.6);
    expect(num(summary.cashSales)).toBe(70);
    expect(num(summary.refunds)).toBe(19.8);
    expect(num(summary.expenses)).toBe(15);
    expect(num(summary.cashIn)).toBe(10);
    expect(num(summary.cashOut)).toBe(5);
    expect(num(summary.openingCash)).toBe(100);
    expect(num(summary.expectedCashBalance)).toBe(153.8);
    expect(num(summary.cogs)).toBe(20);
    expect(num(summary.grossProfit)).toBe(27);
    expect(num(summary.netProfit)).toBe(12);
  });

  it('filters reports by date and enforces report permissions and store access', async () => {
    const empty = await request(app)
      .get(`/api/v1/reports/sales?storeId=${storeId}&from=1999-01-01&to=1999-01-02`)
      .set(bearer(adminToken));
    expect(empty.status).toBe(200);
    expect(num(empty.body.data.grossSales)).toBe(0);
    expect(empty.body.data.transactionCount).toBe(0);

    const cashierSales = await request(app)
      .get(`/api/v1/reports/sales?storeId=${storeId}`)
      .set(bearer(cashierToken));
    expect(cashierSales.status).toBe(200);

    const cashierProfit = await request(app)
      .get('/api/v1/reports/profit')
      .set(bearer(cashierToken));
    expect(cashierProfit.status).toBe(403);

    const cashierFinancial = await request(app)
      .get('/api/v1/reports/financial-summary')
      .set(bearer(cashierToken));
    expect(cashierFinancial.status).toBe(403);

    const cashierOtherStore = await request(app)
      .get(`/api/v1/reports/sales?storeId=${otherStoreId}`)
      .set(bearer(cashierToken));
    expect(cashierOtherStore.status).toBe(403);

    const noReport = await request(app).get('/api/v1/reports/sales').set(bearer(noReportToken));
    expect(noReport.status).toBe(403);

    const noReportExpenses = await request(app).get('/api/v1/expenses').set(bearer(noReportToken));
    expect(noReportExpenses.status).toBe(403);
  });

  it('supports expense category and expense CRUD with permissions', async () => {
    const categories = await request(app).get('/api/v1/expense-categories').set(bearer(adminToken));
    expect(categories.status).toBe(200);
    expect(categories.body.data.map((category: Ref) => category.id)).toContain(expenseCategoryId);

    const inUse = await request(app)
      .delete(`/api/v1/expense-categories/${expenseCategoryId}`)
      .set(bearer(adminToken));
    expect(inUse.status).toBe(409);
    expect(inUse.body.error.code).toBe('EXPENSE_CATEGORY_IN_USE');

    const list = await request(app)
      .get(`/api/v1/expenses?storeId=${storeId}&from=${reportDate}&to=${reportDate}`)
      .set(bearer(adminToken));
    expect(list.status).toBe(200);
    expect(list.body.data.length).toBe(2);

    const detail = await request(app)
      .get(`/api/v1/expenses/${mainExpenseId}`)
      .set(bearer(adminToken));
    expect(detail.status).toBe(200);
    expect(detail.body.data.category.id).toBe(expenseCategoryId);
    expect(detail.body.data.createdByUser).toBeTruthy();

    const updated = await request(app)
      .patch(`/api/v1/expenses/${secondaryExpenseId}`)
      .set(bearer(adminToken))
      .send({ amount: '7.00', description: 'Updated temporary expense' });
    expect(updated.status).toBe(200);
    expect(num(updated.body.data.amount)).toBe(7);

    const deleted = await request(app)
      .delete(`/api/v1/expenses/${secondaryExpenseId}`)
      .set(bearer(adminToken));
    expect(deleted.status).toBe(204);

    const cashierList = await request(app).get('/api/v1/expenses').set(bearer(cashierToken));
    expect(cashierList.status).toBe(403);

    const cashierCreate = await request(app)
      .post('/api/v1/expenses')
      .set(bearer(cashierToken))
      .send({
        storeId,
        categoryId: expenseCategoryId,
        paymentMethod: 'CASH',
        expenseDate: reportDate,
        description: 'Nope',
        amount: '1.00',
      });
    expect(cashierCreate.status).toBe(403);
  });
});
