import { prisma } from '../../config/prisma.js';
import { Prisma } from '../../generated/prisma/client.js';
import type { AuthUser } from '../../types/auth.js';
import { hasAllStoreAccess } from '../../utils/access.js';
import { paginationArgs, paginationMeta } from '../../utils/pagination.js';
import {
  assertReportStore,
  combineSql,
  dateRangeSql,
  decimalValue,
  getReportRange,
  intValue,
  resolveLowStockThreshold,
  resolveReportTimezone,
  SALE_REPORT_STATUSES_SQL,
  storeScopeSql,
} from './report.helpers.js';
import type {
  CashierReportQuery,
  CategorySalesQuery,
  DailySalesQuery,
  DailySummaryQuery,
  FinancialSummaryQuery,
  InventoryReportQuery,
  PaymentReportQuery,
  ProductSalesQuery,
  ProfitReportQuery,
  RefundReportQuery,
  SalesReportQuery,
  StockMovementReportQuery,
} from './report.schemas.js';

interface ReportFilters {
  storeId?: string;
  cashierId?: string;
  registerId?: string;
  productId?: string;
  categoryId?: string;
  paymentMethod?: string;
}

const money = (value: unknown) => decimalValue(value).toDecimalPlaces(2).toString();

const quantity = (value: unknown) => decimalValue(value).toDecimalPlaces(4).toString();

function saleFilters(
  actor: AuthUser,
  filters: ReportFilters,
  range: ReturnType<typeof getReportRange>,
  itemAlias?: string,
  productAlias?: string,
): Prisma.Sql {
  const conditions: Prisma.Sql[] = [
    Prisma.sql`s.status IN ${SALE_REPORT_STATUSES_SQL}`,
    storeScopeSql(actor, filters.storeId, 's'),
    dateRangeSql(Prisma.sql`s."soldAt"`, range),
  ];

  if (filters.cashierId) {
    conditions.push(Prisma.sql`s."cashierId" = ${filters.cashierId}::uuid`);
  }

  if (filters.registerId) {
    conditions.push(Prisma.sql`s."registerId" = ${filters.registerId}::uuid`);
  }

  if (filters.productId && itemAlias) {
    conditions.push(
      Prisma.sql`${Prisma.raw(`"${itemAlias}"."productId"`)} = ${filters.productId}::uuid`,
    );
  }

  if (filters.categoryId && productAlias) {
    conditions.push(
      Prisma.sql`${Prisma.raw(`"${productAlias}"."categoryId"`)} = ${filters.categoryId}::uuid`,
    );
  }

  return combineSql(conditions);
}

function refundFilters(
  actor: AuthUser,
  filters: ReportFilters,
  range: ReturnType<typeof getReportRange>,
  itemAlias?: string,
  productAlias?: string,
): Prisma.Sql {
  const conditions: Prisma.Sql[] = [
    Prisma.sql`r.status = 'COMPLETED'`,
    storeScopeSql(actor, filters.storeId, 'r'),
    dateRangeSql(Prisma.sql`COALESCE(r."refundedAt", r."createdAt")`, range),
  ];

  if (filters.cashierId) {
    conditions.push(Prisma.sql`r."cashierId" = ${filters.cashierId}::uuid`);
  }

  if (filters.registerId) {
    conditions.push(Prisma.sql`s."registerId" = ${filters.registerId}::uuid`);
  }

  if (filters.paymentMethod) {
    conditions.push(
      Prisma.sql`r."paymentMethod" = ${filters.paymentMethod}::${Prisma.raw('"PaymentMethod"')}`,
    );
  }

  if (filters.productId && itemAlias) {
    conditions.push(
      Prisma.sql`${Prisma.raw(`"${itemAlias}"."productId"`)} = ${filters.productId}::uuid`,
    );
  }

  if (filters.categoryId && productAlias) {
    conditions.push(
      Prisma.sql`${Prisma.raw(`"${productAlias}"."categoryId"`)} = ${filters.categoryId}::uuid`,
    );
  }

  return combineSql(conditions);
}

async function salesAndRefundTotals(
  actor: AuthUser,
  filters: ReportFilters,
  range: ReturnType<typeof getReportRange>,
) {
  const saleWhere = saleFilters(actor, filters, range);
  const refundWhere = refundFilters(actor, filters, range);

  const [salesRows, refundRows] = await Promise.all([
    prisma.$queryRaw<
      Array<{
        grossSales: unknown;
        transactionCount: unknown;
        discounts: unknown;
        taxes: unknown;
      }>
    >`
      SELECT
        COALESCE(SUM(s."totalAmount"), 0) AS "grossSales",
        COUNT(*)::int AS "transactionCount",
        COALESCE(SUM(s."discountAmount"), 0) AS "discounts",
        COALESCE(SUM(s."taxAmount"), 0) AS "taxes"
      FROM sales s
      WHERE ${saleWhere}
    `,
    prisma.$queryRaw<Array<{ refunds: unknown; refundCount: unknown }>>`
      SELECT
        COALESCE(SUM(r."refundAmount"), 0) AS "refunds",
        COUNT(*)::int AS "refundCount"
      FROM refunds r
      JOIN sales s ON s.id = r."saleId"
      WHERE ${refundWhere}
    `,
  ]);

  const sales = salesRows[0] ?? { grossSales: 0, transactionCount: 0, discounts: 0, taxes: 0 };
  const refund = refundRows[0] ?? { refunds: 0, refundCount: 0 };
  const grossSales = decimalValue(sales.grossSales);
  const refunds = decimalValue(refund.refunds);

  return {
    grossSales,
    transactionCount: intValue(sales.transactionCount),
    discounts: decimalValue(sales.discounts),
    taxes: decimalValue(sales.taxes),
    refunds,
    refundCount: intValue(refund.refundCount),
    netSales: grossSales.minus(refunds),
  };
}

export async function getSalesReport(actor: AuthUser, query: SalesReportQuery) {
  assertReportStore(actor, query.storeId);
  const timeZone = await resolveReportTimezone(query.storeId);
  const range = getReportRange(query, timeZone);
  const totals = await salesAndRefundTotals(actor, query, range);

  return {
    filters: {
      storeId: query.storeId ?? null,
      cashierId: query.cashierId ?? null,
      registerId: query.registerId ?? null,
      from: query.from ?? null,
      to: query.to ?? null,
      timezone: timeZone,
    },
    grossSales: money(totals.grossSales),
    transactionCount: totals.transactionCount,
    discounts: money(totals.discounts),
    taxes: money(totals.taxes),
    refunds: money(totals.refunds),
    refundCount: totals.refundCount,
    netSales: money(totals.netSales),
  };
}

export async function getProductSalesReport(actor: AuthUser, query: ProductSalesQuery) {
  assertReportStore(actor, query.storeId);
  const timeZone = await resolveReportTimezone(query.storeId);
  const range = getReportRange(query, timeZone);
  const limit = query.limit;
  const offset = paginationArgs(query).skip;
  const saleWhere = saleFilters(actor, query, range, 'si', 'p');
  const refundWhere = refundFilters(actor, query, range, 'ri', 'p2');

  const direction = query.sortOrder.toUpperCase();
  const orderBy =
    query.sortBy === 'name'
      ? Prisma.raw(`p."name" ${direction}`)
      : query.sortBy === 'revenue'
        ? Prisma.raw(`"grossRevenue" ${direction}`)
        : Prisma.raw(`"quantitySold" ${direction}`);

  const [data, countRows] = await Promise.all([
    prisma.$queryRaw<
      Array<{
        productId: string;
        productName: string;
        sku: string;
        categoryId: string | null;
        categoryName: string | null;
        quantitySold: unknown;
        grossRevenue: unknown;
        revenueExcludingTax: unknown;
        cogs: unknown;
        quantityRefunded: unknown;
        refundAmount: unknown;
        refundCogs: unknown;
        refundTax: unknown;
      }>
    >`
      WITH refunds_by_product AS (
        SELECT
          ri."productId",
          COALESCE(SUM(ri."quantity"), 0) AS "quantityRefunded",
          COALESCE(SUM(ri."refundAmount"), 0) AS "refundAmount",
          COALESCE(SUM(CASE WHEN ri.restock THEN ri."quantity" * si2."costPrice" ELSE 0 END), 0) AS "refundCogs",
          COALESCE(SUM(ri."quantity" * si2."taxAmount" / NULLIF(si2."quantity", 0)), 0) AS "refundTax"
        FROM refund_items ri
        JOIN refunds r ON r.id = ri."refundId"
        JOIN sale_items si2 ON si2.id = ri."saleItemId"
        JOIN products p2 ON p2.id = ri."productId"
        JOIN sales s ON s.id = r."saleId"
        WHERE ${refundWhere}
        GROUP BY ri."productId"
      )
      SELECT
        p.id AS "productId",
        p.name AS "productName",
        p.sku AS sku,
        c.id AS "categoryId",
        c.name AS "categoryName",
        COALESCE(SUM(si."quantity"), 0) AS "quantitySold",
        COALESCE(SUM(si."lineTotal"), 0) AS "grossRevenue",
        COALESCE(SUM(si."lineTotal" - si."taxAmount"), 0) AS "revenueExcludingTax",
        COALESCE(SUM(si."costPrice" * si."quantity"), 0) AS cogs,
        COALESCE(rp."quantityRefunded", 0) AS "quantityRefunded",
        COALESCE(rp."refundAmount", 0) AS "refundAmount",
        COALESCE(rp."refundCogs", 0) AS "refundCogs",
        COALESCE(rp."refundTax", 0) AS "refundTax"
      FROM sale_items si
      JOIN sales s ON s.id = si."saleId"
      JOIN products p ON p.id = si."productId"
      LEFT JOIN categories c ON c.id = p."categoryId"
      LEFT JOIN refunds_by_product rp ON rp."productId" = p.id
      WHERE ${saleWhere}
      GROUP BY p.id, p.name, p.sku, c.id, c.name, rp."quantityRefunded", rp."refundAmount", rp."refundCogs", rp."refundTax"
      ORDER BY ${orderBy}
      LIMIT ${limit} OFFSET ${offset}
    `,
    prisma.$queryRaw<Array<{ total: unknown }>>`
      SELECT COUNT(DISTINCT si."productId")::int AS total
      FROM sale_items si
      JOIN sales s ON s.id = si."saleId"
      JOIN products p ON p.id = si."productId"
      WHERE ${saleWhere}
    `,
  ]);

  const total = intValue(countRows[0]?.total);

  return {
    filters: {
      storeId: query.storeId ?? null,
      cashierId: query.cashierId ?? null,
      registerId: query.registerId ?? null,
      categoryId: query.categoryId ?? null,
      from: query.from ?? null,
      to: query.to ?? null,
      timezone: timeZone,
    },
    data: data.map((row) => {
      const quantitySold = decimalValue(row.quantitySold);
      const quantityRefunded = decimalValue(row.quantityRefunded);
      const grossRevenue = decimalValue(row.grossRevenue);
      const refundAmount = decimalValue(row.refundAmount);
      const cogs = decimalValue(row.cogs);
      const refundCogs = decimalValue(row.refundCogs);
      const refundTax = decimalValue(row.refundTax);
      const netRevenueExcludingTax = decimalValue(row.revenueExcludingTax).minus(
        refundAmount.minus(refundTax),
      );

      return {
        productId: row.productId,
        productName: row.productName,
        sku: row.sku,
        categoryId: row.categoryId,
        categoryName: row.categoryName,
        quantitySold: quantity(quantitySold),
        quantityRefunded: quantity(quantityRefunded),
        netQuantity: quantity(quantitySold.minus(quantityRefunded)),
        grossRevenue: money(grossRevenue),
        refundAmount: money(refundAmount),
        netRevenue: money(grossRevenue.minus(refundAmount)),
        revenueExcludingTax: money(netRevenueExcludingTax),
        cogs: money(cogs.minus(refundCogs)),
        grossProfit: money(netRevenueExcludingTax.minus(cogs.minus(refundCogs))),
      };
    }),
    meta: paginationMeta(total, query),
  };
}

export async function getCategorySalesReport(actor: AuthUser, query: CategorySalesQuery) {
  assertReportStore(actor, query.storeId);
  const timeZone = await resolveReportTimezone(query.storeId);
  const range = getReportRange(query, timeZone);
  const saleWhere = saleFilters(actor, query, range, 'si', 'p');
  const refundWhere = refundFilters(actor, query, range, 'ri', 'p2');

  const rows = await prisma.$queryRaw<
    Array<{
      categoryId: string;
      categoryName: string;
      categoryCode: string;
      quantitySold: unknown;
      grossRevenue: unknown;
      revenueExcludingTax: unknown;
      cogs: unknown;
      quantityRefunded: unknown;
      refundAmount: unknown;
      refundCogs: unknown;
      refundTax: unknown;
    }>
  >`
    WITH refunds_by_category AS (
      SELECT
        p2."categoryId",
        COALESCE(SUM(ri."quantity"), 0) AS "quantityRefunded",
        COALESCE(SUM(ri."refundAmount"), 0) AS "refundAmount",
        COALESCE(SUM(CASE WHEN ri.restock THEN ri."quantity" * si2."costPrice" ELSE 0 END), 0) AS "refundCogs",
        COALESCE(SUM(ri."quantity" * si2."taxAmount" / NULLIF(si2."quantity", 0)), 0) AS "refundTax"
      FROM refund_items ri
      JOIN refunds r ON r.id = ri."refundId"
      JOIN sale_items si2 ON si2.id = ri."saleItemId"
      JOIN products p2 ON p2.id = ri."productId"
      JOIN sales s ON s.id = r."saleId"
      WHERE ${refundWhere}
      GROUP BY p2."categoryId"
    )
    SELECT
      c.id AS "categoryId",
      c.name AS "categoryName",
      c.code AS "categoryCode",
      COALESCE(SUM(si."quantity"), 0) AS "quantitySold",
      COALESCE(SUM(si."lineTotal"), 0) AS "grossRevenue",
      COALESCE(SUM(si."lineTotal" - si."taxAmount"), 0) AS "revenueExcludingTax",
      COALESCE(SUM(si."costPrice" * si."quantity"), 0) AS cogs,
      COALESCE(rc."quantityRefunded", 0) AS "quantityRefunded",
      COALESCE(rc."refundAmount", 0) AS "refundAmount",
      COALESCE(rc."refundCogs", 0) AS "refundCogs",
      COALESCE(rc."refundTax", 0) AS "refundTax"
    FROM sale_items si
    JOIN sales s ON s.id = si."saleId"
    JOIN products p ON p.id = si."productId"
    JOIN categories c ON c.id = p."categoryId"
    LEFT JOIN refunds_by_category rc ON rc."categoryId" = c.id
    WHERE ${saleWhere}
    GROUP BY c.id, c.name, c.code, rc."quantityRefunded", rc."refundAmount", rc."refundCogs", rc."refundTax"
    ORDER BY "grossRevenue" DESC
  `;

  return {
    filters: {
      storeId: query.storeId ?? null,
      cashierId: query.cashierId ?? null,
      registerId: query.registerId ?? null,
      categoryId: query.categoryId ?? null,
      from: query.from ?? null,
      to: query.to ?? null,
      timezone: timeZone,
    },
    data: rows.map((row) => {
      const grossRevenue = decimalValue(row.grossRevenue);
      const refundAmount = decimalValue(row.refundAmount);
      const cogs = decimalValue(row.cogs);
      const refundCogs = decimalValue(row.refundCogs);
      const refundTax = decimalValue(row.refundTax);
      const netRevenueExcludingTax = decimalValue(row.revenueExcludingTax).minus(
        refundAmount.minus(refundTax),
      );

      return {
        categoryId: row.categoryId,
        categoryName: row.categoryName,
        categoryCode: row.categoryCode,
        quantitySold: quantity(row.quantitySold),
        quantityRefunded: quantity(row.quantityRefunded),
        grossRevenue: money(grossRevenue),
        refundAmount: money(refundAmount),
        netRevenue: money(grossRevenue.minus(refundAmount)),
        revenueExcludingTax: money(netRevenueExcludingTax),
        cogs: money(cogs.minus(refundCogs)),
        grossProfit: money(netRevenueExcludingTax.minus(cogs.minus(refundCogs))),
      };
    }),
  };
}

async function computeProfit(
  actor: AuthUser,
  query: ProfitReportQuery,
  range: ReturnType<typeof getReportRange>,
) {
  const saleWhere = saleFilters(actor, query, range, 'si', 'p');
  const refundWhere = refundFilters(actor, query, range, 'ri', 'p2');

  const [salesRows, refundRows] = await Promise.all([
    prisma.$queryRaw<
      Array<{
        grossRevenue: unknown;
        revenueExcludingTax: unknown;
        taxes: unknown;
        cogs: unknown;
      }>
    >`
      SELECT
        COALESCE(SUM(si."lineTotal"), 0) AS "grossRevenue",
        COALESCE(SUM(si."lineTotal" - si."taxAmount"), 0) AS "revenueExcludingTax",
        COALESCE(SUM(si."taxAmount"), 0) AS taxes,
        COALESCE(SUM(si."costPrice" * si."quantity"), 0) AS cogs
      FROM sale_items si
      JOIN sales s ON s.id = si."saleId"
      JOIN products p ON p.id = si."productId"
      WHERE ${saleWhere}
    `,
    prisma.$queryRaw<Array<{ refunds: unknown; refundTax: unknown; refundCogs: unknown }>>`
      SELECT
        COALESCE(SUM(ri."refundAmount"), 0) AS refunds,
        COALESCE(SUM(ri."quantity" * si2."taxAmount" / NULLIF(si2."quantity", 0)), 0) AS "refundTax",
        COALESCE(SUM(CASE WHEN ri.restock THEN ri."quantity" * si2."costPrice" ELSE 0 END), 0) AS "refundCogs"
      FROM refund_items ri
      JOIN refunds r ON r.id = ri."refundId"
      JOIN sale_items si2 ON si2.id = ri."saleItemId"
      JOIN products p2 ON p2.id = ri."productId"
      JOIN sales s ON s.id = r."saleId"
      WHERE ${refundWhere}
    `,
  ]);

  const sales = salesRows[0] ?? {
    grossRevenue: 0,
    revenueExcludingTax: 0,
    taxes: 0,
    cogs: 0,
  };
  const refund = refundRows[0] ?? { refunds: 0, refundTax: 0, refundCogs: 0 };

  const grossRevenue = decimalValue(sales.grossRevenue);
  const refunds = decimalValue(refund.refunds);
  const taxes = decimalValue(sales.taxes).minus(decimalValue(refund.refundTax));
  const revenueExcludingTax = decimalValue(sales.revenueExcludingTax).minus(
    refunds.minus(decimalValue(refund.refundTax)),
  );
  const cogs = decimalValue(sales.cogs).minus(decimalValue(refund.refundCogs));

  return {
    grossRevenue,
    refunds,
    taxes,
    revenueExcludingTax,
    cogs,
    grossProfit: revenueExcludingTax.minus(cogs),
  };
}

export async function getProfitReport(actor: AuthUser, query: ProfitReportQuery) {
  assertReportStore(actor, query.storeId);
  const timeZone = await resolveReportTimezone(query.storeId);
  const range = getReportRange(query, timeZone);
  const profit = await computeProfit(actor, query, range);

  return {
    filters: {
      storeId: query.storeId ?? null,
      cashierId: query.cashierId ?? null,
      registerId: query.registerId ?? null,
      productId: query.productId ?? null,
      categoryId: query.categoryId ?? null,
      from: query.from ?? null,
      to: query.to ?? null,
      timezone: timeZone,
    },
    grossRevenue: money(profit.grossRevenue),
    refunds: money(profit.refunds),
    taxes: money(profit.taxes),
    revenueExcludingTax: money(profit.revenueExcludingTax),
    cogs: money(profit.cogs),
    grossProfit: money(profit.grossProfit),
  };
}

export async function getInventoryReport(actor: AuthUser, query: InventoryReportQuery) {
  assertReportStore(actor, query.storeId);
  const threshold = query.threshold ?? (await resolveLowStockThreshold(query.storeId));
  const conditions: Prisma.Sql[] = [storeScopeSql(actor, query.storeId, 'w')];

  if (query.warehouseId) {
    conditions.push(Prisma.sql`st."warehouseId" = ${query.warehouseId}::uuid`);
  }

  if (query.productId) {
    conditions.push(Prisma.sql`st."productId" = ${query.productId}::uuid`);
  }

  if (query.categoryId) {
    conditions.push(Prisma.sql`p."categoryId" = ${query.categoryId}::uuid`);
  }

  if (query.search) {
    conditions.push(
      Prisma.sql`(p.name ILIKE ${`%${query.search}%`} OR p.sku ILIKE ${`%${query.search}%`} OR p.barcode ILIKE ${`%${query.search}%`})`,
    );
  }

  if (query.lowStock) {
    conditions.push(Prisma.sql`(st."quantity" - st."reservedQuantity") <= ${threshold}::numeric`);
  }

  const where = combineSql(conditions);
  const direction = query.sortOrder.toUpperCase();
  const orderBy =
    query.sortBy === 'quantity'
      ? Prisma.raw(`st."quantity" ${direction}`)
      : query.sortBy === 'value'
        ? Prisma.raw(`(st."quantity" * p."costPrice") ${direction}`)
        : Prisma.raw(`p."name" ${direction}`);
  const { skip, take } = paginationArgs(query);

  const [data, countRows, summaryRows] = await Promise.all([
    prisma.$queryRaw<
      Array<{
        stockId: string;
        warehouseId: string;
        warehouseName: string;
        warehouseCode: string;
        productId: string;
        productName: string;
        sku: string;
        barcode: string | null;
        categoryId: string | null;
        categoryName: string | null;
        quantity: unknown;
        reservedQuantity: unknown;
        availableQuantity: unknown;
        unitCost: unknown;
        stockValue: unknown;
      }>
    >`
      SELECT
        st.id AS "stockId",
        w.id AS "warehouseId",
        w.name AS "warehouseName",
        w.code AS "warehouseCode",
        p.id AS "productId",
        p.name AS "productName",
        p.sku AS sku,
        p.barcode AS barcode,
        c.id AS "categoryId",
        c.name AS "categoryName",
        st."quantity" AS quantity,
        st."reservedQuantity" AS "reservedQuantity",
        (st."quantity" - st."reservedQuantity") AS "availableQuantity",
        p."costPrice" AS "unitCost",
        (st."quantity" * p."costPrice") AS "stockValue"
      FROM stocks st
      JOIN warehouses w ON w.id = st."warehouseId"
      JOIN products p ON p.id = st."productId"
      LEFT JOIN categories c ON c.id = p."categoryId"
      WHERE ${where}
      ORDER BY ${orderBy}
      LIMIT ${take} OFFSET ${skip}
    `,
    prisma.$queryRaw<Array<{ total: unknown }>>`
      SELECT COUNT(*)::int AS total
      FROM stocks st
      JOIN warehouses w ON w.id = st."warehouseId"
      JOIN products p ON p.id = st."productId"
      WHERE ${where}
    `,
    prisma.$queryRaw<
      Array<{
        totalItems: unknown;
        totalQuantity: unknown;
        totalValue: unknown;
        lowStockCount: unknown;
      }>
    >`
      SELECT
        COUNT(*)::int AS "totalItems",
        COALESCE(SUM(st."quantity"), 0) AS "totalQuantity",
        COALESCE(SUM(st."quantity" * p."costPrice"), 0) AS "totalValue",
        (COUNT(*) FILTER (WHERE (st."quantity" - st."reservedQuantity") <= ${threshold}::numeric))::int AS "lowStockCount"
      FROM stocks st
      JOIN warehouses w ON w.id = st."warehouseId"
      JOIN products p ON p.id = st."productId"
      WHERE ${where}
    `,
  ]);

  const total = intValue(countRows[0]?.total);
  const summary = summaryRows[0] ?? {
    totalItems: 0,
    totalQuantity: 0,
    totalValue: 0,
    lowStockCount: 0,
  };

  return {
    filters: {
      storeId: query.storeId ?? null,
      warehouseId: query.warehouseId ?? null,
      productId: query.productId ?? null,
      categoryId: query.categoryId ?? null,
      lowStock: query.lowStock ?? false,
      timezone: null,
    },
    data: data.map((row) => ({
      stockId: row.stockId,
      warehouse: {
        id: row.warehouseId,
        name: row.warehouseName,
        code: row.warehouseCode,
      },
      product: {
        id: row.productId,
        name: row.productName,
        sku: row.sku,
        barcode: row.barcode,
        categoryId: row.categoryId,
        categoryName: row.categoryName,
      },
      quantity: quantity(row.quantity),
      reservedQuantity: quantity(row.reservedQuantity),
      availableQuantity: quantity(row.availableQuantity),
      unitCost: money(row.unitCost),
      stockValue: money(row.stockValue),
      lowStock: decimalValue(row.availableQuantity).lte(threshold),
    })),
    meta: paginationMeta(total, query),
    summary: {
      totalItems: intValue(summary.totalItems),
      totalQuantity: quantity(summary.totalQuantity),
      totalValue: money(summary.totalValue),
      lowStockCount: intValue(summary.lowStockCount),
      threshold,
    },
  };
}

export async function getStockMovementReport(actor: AuthUser, query: StockMovementReportQuery) {
  assertReportStore(actor, query.storeId);
  const timeZone = await resolveReportTimezone(query.storeId);
  const range = getReportRange(query, timeZone);
  const conditions: Prisma.Sql[] = [
    storeScopeSql(actor, query.storeId, 'w'),
    dateRangeSql(Prisma.sql`sm."createdAt"`, range),
  ];

  if (query.warehouseId) {
    conditions.push(Prisma.sql`sm."warehouseId" = ${query.warehouseId}::uuid`);
  }

  if (query.productId) {
    conditions.push(Prisma.sql`sm."productId" = ${query.productId}::uuid`);
  }

  if (query.type) {
    conditions.push(Prisma.sql`sm.type = ${query.type}::${Prisma.raw('"StockMovementType"')}`);
  }

  const rows = await prisma.$queryRaw<
    Array<{ type: string; quantityChange: unknown; movementCount: unknown }>
  >`
    SELECT
      sm.type AS type,
      COALESCE(SUM(sm."quantity"), 0) AS "quantityChange",
      COUNT(*)::int AS "movementCount"
    FROM stock_movements sm
    JOIN warehouses w ON w.id = sm."warehouseId"
    WHERE ${combineSql(conditions)}
    GROUP BY sm.type
    ORDER BY sm.type
  `;

  const byType = rows.map((row) => ({
    type: row.type,
    quantityChange: quantity(row.quantityChange),
    movementCount: intValue(row.movementCount),
  }));

  const totals = new Map(byType.map((row) => [row.type, new Prisma.Decimal(row.quantityChange)]));
  const total = (type: string) => totals.get(type) ?? new Prisma.Decimal(0);
  const netChange = byType.reduce(
    (sum, row) => sum.plus(row.quantityChange),
    new Prisma.Decimal(0),
  );

  return {
    filters: {
      storeId: query.storeId ?? null,
      warehouseId: query.warehouseId ?? null,
      productId: query.productId ?? null,
      type: query.type ?? null,
      from: query.from ?? null,
      to: query.to ?? null,
      timezone: timeZone,
    },
    byType,
    totals: {
      received: quantity(total('PURCHASE')),
      sold: quantity(total('SALE').abs()),
      saleReturns: quantity(total('SALE_RETURN')),
      purchaseReturns: quantity(total('PURCHASE_RETURN')),
      transferIn: quantity(total('TRANSFER_IN')),
      transferOut: quantity(total('TRANSFER_OUT')),
      adjustmentIn: quantity(total('ADJUSTMENT_IN')),
      adjustmentOut: quantity(total('ADJUSTMENT_OUT')),
      openingStock: quantity(total('OPENING_STOCK')),
      stockCount: quantity(total('STOCK_COUNT')),
      netChange: quantity(netChange),
    },
  };
}

export async function getPaymentReport(actor: AuthUser, query: PaymentReportQuery) {
  assertReportStore(actor, query.storeId);
  const timeZone = await resolveReportTimezone(query.storeId);
  const range = getReportRange(query, timeZone);
  const saleWhere = saleFilters(actor, query, range);
  const paymentConditions: Prisma.Sql[] = [
    saleWhere,
    Prisma.sql`p.status NOT IN ('PENDING', 'FAILED')`,
    dateRangeSql(Prisma.sql`COALESCE(p."paidAt", p."createdAt")`, range),
  ];

  if (query.method) {
    paymentConditions.push(
      Prisma.sql`p.method = ${query.method}::${Prisma.raw('"PaymentMethod"')}`,
    );
  }

  const refundWhere = refundFilters(
    actor,
    {
      ...query,
      paymentMethod: query.method,
    },
    range,
  );

  const [paymentRows, refundRows] = await Promise.all([
    prisma.$queryRaw<
      Array<{
        method: string;
        payments: unknown;
        paymentCount: unknown;
        refundedOnPayments: unknown;
      }>
    >`
      SELECT
        p.method AS method,
        COALESCE(SUM(p."amount"), 0) AS payments,
        COUNT(*)::int AS "paymentCount",
        COALESCE(SUM(p."refundedAmount"), 0) AS "refundedOnPayments"
      FROM payments p
      JOIN sales s ON s.id = p."saleId"
      WHERE ${combineSql(paymentConditions)}
      GROUP BY p.method
      ORDER BY p.method
    `,
    prisma.$queryRaw<Array<{ method: string; refunds: unknown; refundCount: unknown }>>`
      SELECT
        r."paymentMethod" AS method,
        COALESCE(SUM(r."refundAmount"), 0) AS refunds,
        COUNT(*)::int AS "refundCount"
      FROM refunds r
      JOIN sales s ON s.id = r."saleId"
      WHERE ${refundWhere}
      GROUP BY r."paymentMethod"
      ORDER BY r."paymentMethod"
    `,
  ]);

  const methods = new Map<
    string,
    {
      method: string;
      payments: Prisma.Decimal;
      paymentCount: number;
      refunds: Prisma.Decimal;
      refundCount: number;
    }
  >();

  for (const row of paymentRows) {
    methods.set(row.method, {
      method: row.method,
      payments: decimalValue(row.payments),
      paymentCount: intValue(row.paymentCount),
      refunds: new Prisma.Decimal(0),
      refundCount: 0,
    });
  }

  for (const row of refundRows) {
    const existing = methods.get(row.method) ?? {
      method: row.method,
      payments: new Prisma.Decimal(0),
      paymentCount: 0,
      refunds: new Prisma.Decimal(0),
      refundCount: 0,
    };

    existing.refunds = decimalValue(row.refunds);
    existing.refundCount = intValue(row.refundCount);
    methods.set(row.method, existing);
  }

  return {
    filters: {
      storeId: query.storeId ?? null,
      cashierId: query.cashierId ?? null,
      registerId: query.registerId ?? null,
      method: query.method ?? null,
      from: query.from ?? null,
      to: query.to ?? null,
      timezone: timeZone,
    },
    data: [...methods.values()].map((row) => ({
      method: row.method,
      payments: money(row.payments),
      paymentCount: row.paymentCount,
      refunds: money(row.refunds),
      refundCount: row.refundCount,
      net: money(row.payments.minus(row.refunds)),
    })),
  };
}

export async function getCashierReport(actor: AuthUser, query: CashierReportQuery) {
  assertReportStore(actor, query.storeId);
  const timeZone = await resolveReportTimezone(query.storeId);
  const range = getReportRange(query, timeZone);

  const conditions: Prisma.Sql[] = [
    Prisma.sql`s.status IN ${SALE_REPORT_STATUSES_SQL}`,
    storeScopeSql(actor, query.storeId, 's'),
    dateRangeSql(Prisma.sql`s."soldAt"`, range),
  ];

  if (query.cashierId) {
    conditions.push(Prisma.sql`s."cashierId" = ${query.cashierId}::uuid`);
  }

  const saleWhere = combineSql(conditions);
  const refundWhere = combineSql([
    Prisma.sql`r.status = 'COMPLETED'`,
    storeScopeSql(actor, query.storeId, 'r'),
    dateRangeSql(Prisma.sql`COALESCE(r."refundedAt", r."createdAt")`, range),
    ...(query.cashierId ? [Prisma.sql`r."cashierId" = ${query.cashierId}::uuid`] : []),
  ]);

  const [salesRows, cashRows, refundRows, shiftRows] = await Promise.all([
    prisma.$queryRaw<
      Array<{
        cashierId: string;
        name: string;
        username: string;
        transactions: unknown;
        grossSales: unknown;
        discounts: unknown;
        taxes: unknown;
        changeAmount: unknown;
      }>
    >`
      SELECT
        s."cashierId" AS "cashierId",
        u.name AS name,
        u.username AS username,
        COUNT(*)::int AS transactions,
        COALESCE(SUM(s."totalAmount"), 0) AS "grossSales",
        COALESCE(SUM(s."discountAmount"), 0) AS discounts,
        COALESCE(SUM(s."taxAmount"), 0) AS taxes,
        COALESCE(SUM(s."changeAmount"), 0) AS "changeAmount"
      FROM sales s
      JOIN users u ON u.id = s."cashierId"
      WHERE ${saleWhere}
      GROUP BY s."cashierId", u.name, u.username
    `,
    prisma.$queryRaw<Array<{ cashierId: string; cashReceived: unknown }>>`
      SELECT
        s."cashierId" AS "cashierId",
        COALESCE(SUM(p."amount"), 0) AS "cashReceived"
      FROM payments p
      JOIN sales s ON s.id = p."saleId"
      WHERE ${saleWhere}
        AND p.method = 'CASH'
        AND p.status NOT IN ('PENDING', 'FAILED')
      GROUP BY s."cashierId"
    `,
    prisma.$queryRaw<
      Array<{
        cashierId: string;
        refunds: unknown;
        refundCount: unknown;
        cashRefunds: unknown;
      }>
    >`
      SELECT
        r."cashierId" AS "cashierId",
        COALESCE(SUM(r."refundAmount"), 0) AS refunds,
        COUNT(*)::int AS "refundCount",
        COALESCE(SUM(CASE WHEN r."paymentMethod" = 'CASH' THEN r."refundAmount" ELSE 0 END), 0) AS "cashRefunds"
      FROM refunds r
      JOIN sales s ON s.id = r."saleId"
      WHERE ${refundWhere}
      GROUP BY r."cashierId"
    `,
    prisma.$queryRaw<
      Array<{
        cashierId: string;
        shiftCount: unknown;
        expectedCash: unknown;
        actualCash: unknown;
        cashDifference: unknown;
      }>
    >`
      SELECT
        sh."cashierId" AS "cashierId",
        COUNT(*)::int AS "shiftCount",
        COALESCE(SUM(sh."expectedCash"), 0) AS "expectedCash",
        COALESCE(SUM(sh."actualCash"), 0) AS "actualCash",
        COALESCE(SUM(sh."cashDifference"), 0) AS "cashDifference"
      FROM shifts sh
      WHERE ${storeScopeSql(actor, query.storeId, 'sh')}
        AND ${dateRangeSql(Prisma.sql`sh."openedAt"`, range)}
        AND sh.status = 'CLOSED'
        ${query.cashierId ? Prisma.sql`AND sh."cashierId" = ${query.cashierId}::uuid` : Prisma.sql``}
      GROUP BY sh."cashierId"
    `,
  ]);

  const rows = new Map<
    string,
    {
      cashierId: string;
      name: string;
      username: string;
      transactions: number;
      grossSales: Prisma.Decimal;
      discounts: Prisma.Decimal;
      taxes: Prisma.Decimal;
      changeAmount: Prisma.Decimal;
      cashReceived: Prisma.Decimal;
      refunds: Prisma.Decimal;
      refundCount: number;
      cashRefunds: Prisma.Decimal;
      shiftCount: number;
      expectedCash: Prisma.Decimal;
      actualCash: Prisma.Decimal;
      cashDifference: Prisma.Decimal;
    }
  >();

  const ensure = (cashierId: string, name = '', username = '') => {
    const existing = rows.get(cashierId);

    if (existing) {
      if (!existing.name) existing.name = name;
      if (!existing.username) existing.username = username;
      return existing;
    }

    const created = {
      cashierId,
      name,
      username,
      transactions: 0,
      grossSales: new Prisma.Decimal(0),
      discounts: new Prisma.Decimal(0),
      taxes: new Prisma.Decimal(0),
      changeAmount: new Prisma.Decimal(0),
      cashReceived: new Prisma.Decimal(0),
      refunds: new Prisma.Decimal(0),
      refundCount: 0,
      cashRefunds: new Prisma.Decimal(0),
      shiftCount: 0,
      expectedCash: new Prisma.Decimal(0),
      actualCash: new Prisma.Decimal(0),
      cashDifference: new Prisma.Decimal(0),
    };

    rows.set(cashierId, created);
    return created;
  };

  for (const row of salesRows) {
    const target = ensure(row.cashierId, row.name, row.username);
    target.transactions = intValue(row.transactions);
    target.grossSales = decimalValue(row.grossSales);
    target.discounts = decimalValue(row.discounts);
    target.taxes = decimalValue(row.taxes);
    target.changeAmount = decimalValue(row.changeAmount);
  }

  for (const row of cashRows) {
    ensure(row.cashierId).cashReceived = decimalValue(row.cashReceived);
  }

  for (const row of refundRows) {
    const target = ensure(row.cashierId);
    target.refunds = decimalValue(row.refunds);
    target.refundCount = intValue(row.refundCount);
    target.cashRefunds = decimalValue(row.cashRefunds);
  }

  for (const row of shiftRows) {
    const target = ensure(row.cashierId);
    target.shiftCount = intValue(row.shiftCount);
    target.expectedCash = decimalValue(row.expectedCash);
    target.actualCash = decimalValue(row.actualCash);
    target.cashDifference = decimalValue(row.cashDifference);
  }

  const missingIds = [...rows.values()].filter((row) => !row.name).map((row) => row.cashierId);

  if (missingIds.length > 0) {
    const users = await prisma.user.findMany({
      where: { id: { in: missingIds } },
      select: { id: true, name: true, username: true },
    });

    for (const user of users) {
      const target = rows.get(user.id);
      if (target) {
        target.name = user.name;
        target.username = user.username;
      }
    }
  }

  return {
    filters: {
      storeId: query.storeId ?? null,
      cashierId: query.cashierId ?? null,
      from: query.from ?? null,
      to: query.to ?? null,
      timezone: timeZone,
    },
    data: [...rows.values()]
      .map((row) => ({
        cashierId: row.cashierId,
        name: row.name,
        username: row.username,
        transactions: row.transactions,
        grossSales: money(row.grossSales),
        discounts: money(row.discounts),
        taxes: money(row.taxes),
        cashReceived: money(row.cashReceived),
        cashChange: money(row.changeAmount),
        cashRefunds: money(row.cashRefunds),
        netCash: money(row.cashReceived.minus(row.changeAmount).minus(row.cashRefunds)),
        refunds: money(row.refunds),
        refundCount: row.refundCount,
        shiftCount: row.shiftCount,
        expectedCash: money(row.expectedCash),
        actualCash: money(row.actualCash),
        cashDifference: money(row.cashDifference),
      }))
      .sort((a, b) => a.name.localeCompare(b.name)),
  };
}

export async function getRefundReport(actor: AuthUser, query: RefundReportQuery) {
  assertReportStore(actor, query.storeId);
  const timeZone = await resolveReportTimezone(query.storeId);
  const range = getReportRange(query, timeZone);
  const refundWhere = refundFilters(actor, query, range);

  const [summaryRows, reasonRows, productRows] = await Promise.all([
    prisma.$queryRaw<Array<{ refunds: unknown; refundCount: unknown }>>`
      SELECT
        COALESCE(SUM(r."refundAmount"), 0) AS refunds,
        COUNT(*)::int AS "refundCount"
      FROM refunds r
      JOIN sales s ON s.id = r."saleId"
      WHERE ${refundWhere}
    `,
    prisma.$queryRaw<Array<{ reason: string; refunds: unknown; refundCount: unknown }>>`
      SELECT
        r.reason AS reason,
        COALESCE(SUM(r."refundAmount"), 0) AS refunds,
        COUNT(*)::int AS "refundCount"
      FROM refunds r
      JOIN sales s ON s.id = r."saleId"
      WHERE ${refundWhere}
      GROUP BY r.reason
      ORDER BY refunds DESC
    `,
    prisma.$queryRaw<
      Array<{
        productId: string;
        productName: string;
        sku: string;
        quantity: unknown;
        refunds: unknown;
      }>
    >`
      SELECT
        p.id AS "productId",
        p.name AS "productName",
        p.sku AS sku,
        COALESCE(SUM(ri."quantity"), 0) AS quantity,
        COALESCE(SUM(ri."refundAmount"), 0) AS refunds
      FROM refund_items ri
      JOIN refunds r ON r.id = ri."refundId"
      JOIN sale_items si2 ON si2.id = ri."saleItemId"
      JOIN products p ON p.id = ri."productId"
      JOIN sales s ON s.id = r."saleId"
      WHERE ${refundFilters(actor, query, range, 'ri', 'p')}
      GROUP BY p.id, p.name, p.sku
      ORDER BY refunds DESC
    `,
  ]);

  const summary = summaryRows[0] ?? { refunds: 0, refundCount: 0 };

  return {
    filters: {
      storeId: query.storeId ?? null,
      cashierId: query.cashierId ?? null,
      registerId: query.registerId ?? null,
      paymentMethod: query.paymentMethod ?? null,
      from: query.from ?? null,
      to: query.to ?? null,
      timezone: timeZone,
    },
    refunds: money(summary.refunds),
    refundCount: intValue(summary.refundCount),
    byReason: reasonRows.map((row) => ({
      reason: row.reason,
      refunds: money(row.refunds),
      refundCount: intValue(row.refundCount),
    })),
    byProduct: productRows.map((row) => ({
      productId: row.productId,
      productName: row.productName,
      sku: row.sku,
      quantity: quantity(row.quantity),
      refunds: money(row.refunds),
    })),
  };
}

export async function getDailySalesReport(actor: AuthUser, query: DailySalesQuery) {
  assertReportStore(actor, query.storeId);
  const timeZone = await resolveReportTimezone(query.storeId);
  const range = getReportRange(query, timeZone);
  const saleWhere = saleFilters(actor, query, range);
  const refundWhere = refundFilters(actor, query, range);

  const [salesRows, refundRows] = await Promise.all([
    prisma.$queryRaw<
      Array<{
        storeId: string;
        storeName: string;
        date: string;
        transactions: unknown;
        grossSales: unknown;
        discounts: unknown;
        taxes: unknown;
      }>
    >`
      SELECT
        s."storeId" AS "storeId",
        st.name AS "storeName",
        TO_CHAR(s."soldAt" AT TIME ZONE ${timeZone}, 'YYYY-MM-DD') AS date,
        COUNT(*)::int AS transactions,
        COALESCE(SUM(s."totalAmount"), 0) AS "grossSales",
        COALESCE(SUM(s."discountAmount"), 0) AS discounts,
        COALESCE(SUM(s."taxAmount"), 0) AS taxes
      FROM sales s
      JOIN stores st ON st.id = s."storeId"
      WHERE ${saleWhere}
      GROUP BY 1, 2, 3
      ORDER BY date DESC, st.name ASC
    `,
    prisma.$queryRaw<
      Array<{
        storeId: string;
        storeName: string;
        date: string;
        refunds: unknown;
        refundCount: unknown;
      }>
    >`
      SELECT
        r."storeId" AS "storeId",
        st.name AS "storeName",
        TO_CHAR(COALESCE(r."refundedAt", r."createdAt") AT TIME ZONE ${timeZone}, 'YYYY-MM-DD') AS date,
        COALESCE(SUM(r."refundAmount"), 0) AS refunds,
        COUNT(*)::int AS "refundCount"
      FROM refunds r
      JOIN sales s ON s.id = r."saleId"
      JOIN stores st ON st.id = r."storeId"
      WHERE ${refundWhere}
      GROUP BY 1, 2, 3
    `,
  ]);

  const rows = new Map<
    string,
    {
      storeId: string;
      storeName: string;
      date: string;
      transactions: number;
      grossSales: Prisma.Decimal;
      discounts: Prisma.Decimal;
      taxes: Prisma.Decimal;
      refunds: Prisma.Decimal;
      refundCount: number;
    }
  >();

  const ensure = (storeId: string, storeName: string, date: string) => {
    const key = `${storeId}|${date}`;
    const existing = rows.get(key);

    if (existing) {
      return existing;
    }

    const created = {
      storeId,
      storeName,
      date,
      transactions: 0,
      grossSales: new Prisma.Decimal(0),
      discounts: new Prisma.Decimal(0),
      taxes: new Prisma.Decimal(0),
      refunds: new Prisma.Decimal(0),
      refundCount: 0,
    };

    rows.set(key, created);
    return created;
  };

  for (const row of salesRows) {
    const target = ensure(row.storeId, row.storeName, row.date);
    target.transactions = intValue(row.transactions);
    target.grossSales = decimalValue(row.grossSales);
    target.discounts = decimalValue(row.discounts);
    target.taxes = decimalValue(row.taxes);
  }

  for (const row of refundRows) {
    const target = ensure(row.storeId, row.storeName, row.date);
    target.refunds = decimalValue(row.refunds);
    target.refundCount = intValue(row.refundCount);
  }

  return {
    filters: {
      storeId: query.storeId ?? null,
      from: query.from ?? null,
      to: query.to ?? null,
      timezone: timeZone,
    },
    data: [...rows.values()]
      .map((row) => ({
        storeId: row.storeId,
        storeName: row.storeName,
        date: row.date,
        transactions: row.transactions,
        grossSales: money(row.grossSales),
        discounts: money(row.discounts),
        taxes: money(row.taxes),
        refunds: money(row.refunds),
        refundCount: row.refundCount,
        netSales: money(row.grossSales.minus(row.refunds)),
      }))
      .sort((a, b) => b.date.localeCompare(a.date) || a.storeName.localeCompare(b.storeName)),
  };
}

export async function getFinancialSummary(actor: AuthUser, query: FinancialSummaryQuery) {
  assertReportStore(actor, query.storeId);
  const timeZone = await resolveReportTimezone(query.storeId);
  const range = getReportRange(query, timeZone);
  const totals = await salesAndRefundTotals(actor, query, range);
  const profit = await computeProfit(actor, query, range);

  const expenseWhere: Prisma.ExpenseWhereInput = {
    ...(query.storeId
      ? { storeId: query.storeId }
      : hasAllStoreAccess(actor)
        ? {}
        : { storeId: { in: actor.storeIds } }),
    ...(range.from || range.toExclusive
      ? {
          expenseDate: {
            ...(range.from ? { gte: range.from } : {}),
            ...(range.toExclusive ? { lt: range.toExclusive } : {}),
          },
        }
      : {}),
  };

  const expenseAggregate = await prisma.expense.aggregate({
    where: expenseWhere,
    _sum: { amount: true },
  });
  const expenses = new Prisma.Decimal(expenseAggregate._sum.amount ?? 0);

  return {
    filters: {
      storeId: query.storeId ?? null,
      cashierId: query.cashierId ?? null,
      registerId: query.registerId ?? null,
      from: query.from ?? null,
      to: query.to ?? null,
      timezone: timeZone,
    },
    grossSales: money(totals.grossSales),
    discounts: money(totals.discounts),
    taxes: money(profit.taxes),
    refunds: money(totals.refunds),
    netSales: money(totals.netSales),
    revenueExcludingTax: money(profit.revenueExcludingTax),
    cogs: money(profit.cogs),
    grossProfit: money(profit.grossProfit),
    expenses: money(expenses),
    netProfit: money(profit.grossProfit.minus(expenses)),
  };
}

interface DailySummaryAccumulator {
  storeId: string;
  storeName: string;
  date: string;
  transactions: number;
  totalSales: Prisma.Decimal;
  discounts: Prisma.Decimal;
  taxes: Prisma.Decimal;
  changeAmount: Prisma.Decimal;
  cashSales: Prisma.Decimal;
  cardSales: Prisma.Decimal;
  qrBankSales: Prisma.Decimal;
  otherSales: Prisma.Decimal;
  refunds: Prisma.Decimal;
  cashRefunds: Prisma.Decimal;
  refundTax: Prisma.Decimal;
  refundCogs: Prisma.Decimal;
  cogs: Prisma.Decimal;
  expenses: Prisma.Decimal;
  cashIn: Prisma.Decimal;
  cashOut: Prisma.Decimal;
  openingCash: Prisma.Decimal;
}

export async function getDailyFinancialSummary(actor: AuthUser, query: DailySummaryQuery) {
  assertReportStore(actor, query.storeId);
  const timeZone = await resolveReportTimezone(query.storeId);
  const range = getReportRange(query, timeZone);
  const saleWhere = saleFilters(actor, query, range);
  const refundWhere = refundFilters(actor, query, range);
  const storeWhere = storeScopeSql(actor, query.storeId, 'e');

  const [salesRows, cogsRows, refundRows, paymentRows, expenseRows, cashRows, shiftRows] =
    await Promise.all([
      prisma.$queryRaw<
        Array<{
          storeId: string;
          date: string;
          transactions: unknown;
          totalSales: unknown;
          discounts: unknown;
          taxes: unknown;
          changeAmount: unknown;
        }>
      >`
        SELECT
          s."storeId" AS "storeId",
          TO_CHAR(s."soldAt" AT TIME ZONE ${timeZone}, 'YYYY-MM-DD') AS date,
          COUNT(*)::int AS transactions,
          COALESCE(SUM(s."totalAmount"), 0) AS "totalSales",
          COALESCE(SUM(s."discountAmount"), 0) AS discounts,
          COALESCE(SUM(s."taxAmount"), 0) AS taxes,
          COALESCE(SUM(s."changeAmount"), 0) AS "changeAmount"
        FROM sales s
        WHERE ${saleWhere}
        GROUP BY 1, 2
      `,
      prisma.$queryRaw<Array<{ storeId: string; date: string; cogs: unknown }>>`
        SELECT
          s."storeId" AS "storeId",
          TO_CHAR(s."soldAt" AT TIME ZONE ${timeZone}, 'YYYY-MM-DD') AS date,
          COALESCE(SUM(si."costPrice" * si."quantity"), 0) AS cogs
        FROM sale_items si
        JOIN sales s ON s.id = si."saleId"
        WHERE ${saleWhere}
        GROUP BY 1, 2
      `,
      prisma.$queryRaw<
        Array<{
          storeId: string;
          date: string;
          refunds: unknown;
          cashRefunds: unknown;
          refundTax: unknown;
          refundCogs: unknown;
        }>
      >`
        SELECT
          r."storeId" AS "storeId",
          TO_CHAR(COALESCE(r."refundedAt", r."createdAt") AT TIME ZONE ${timeZone}, 'YYYY-MM-DD') AS date,
          COALESCE(SUM(r."refundAmount"), 0) AS refunds,
          COALESCE(SUM(CASE WHEN r."paymentMethod" = 'CASH' THEN r."refundAmount" ELSE 0 END), 0) AS "cashRefunds",
          COALESCE(SUM(ri."quantity" * si2."taxAmount" / NULLIF(si2."quantity", 0)), 0) AS "refundTax",
          COALESCE(SUM(CASE WHEN ri.restock THEN ri."quantity" * si2."costPrice" ELSE 0 END), 0) AS "refundCogs"
        FROM refunds r
        JOIN refund_items ri ON ri."refundId" = r.id
        JOIN sale_items si2 ON si2.id = ri."saleItemId"
        JOIN sales s ON s.id = r."saleId"
        WHERE ${refundWhere}
        GROUP BY 1, 2
      `,
      prisma.$queryRaw<Array<{ storeId: string; date: string; method: string; amount: unknown }>>`
        SELECT
          s."storeId" AS "storeId",
          TO_CHAR(s."soldAt" AT TIME ZONE ${timeZone}, 'YYYY-MM-DD') AS date,
          p.method AS method,
          COALESCE(SUM(p."amount"), 0) AS amount
        FROM payments p
        JOIN sales s ON s.id = p."saleId"
        WHERE ${saleWhere}
          AND p.status NOT IN ('PENDING', 'FAILED')
        GROUP BY 1, 2, 3
      `,
      prisma.$queryRaw<Array<{ storeId: string; date: string; expenses: unknown }>>`
        SELECT
          e."storeId" AS "storeId",
          TO_CHAR(e."expenseDate" AT TIME ZONE ${timeZone}, 'YYYY-MM-DD') AS date,
          COALESCE(SUM(e."amount"), 0) AS expenses
        FROM expenses e
        WHERE ${storeWhere}
          AND ${dateRangeSql(Prisma.sql`e."expenseDate"`, range)}
        GROUP BY 1, 2
      `,
      prisma.$queryRaw<Array<{ storeId: string; date: string; cashIn: unknown; cashOut: unknown }>>`
        SELECT
          sh."storeId" AS "storeId",
          TO_CHAR(ct."createdAt" AT TIME ZONE ${timeZone}, 'YYYY-MM-DD') AS date,
          COALESCE(SUM(CASE WHEN ct.type = 'CASH_IN' THEN ct."amount" ELSE 0 END), 0) AS "cashIn",
          COALESCE(SUM(CASE WHEN ct.type = 'CASH_OUT' THEN ct."amount" ELSE 0 END), 0) AS "cashOut"
        FROM cash_transactions ct
        JOIN shifts sh ON sh.id = ct."shiftId"
        WHERE ${storeScopeSql(actor, query.storeId, 'sh')}
          AND ${dateRangeSql(Prisma.sql`ct."createdAt"`, range)}
        GROUP BY 1, 2
      `,
      prisma.$queryRaw<Array<{ storeId: string; date: string; openingCash: unknown }>>`
        SELECT
          sh."storeId" AS "storeId",
          TO_CHAR(sh."openedAt" AT TIME ZONE ${timeZone}, 'YYYY-MM-DD') AS date,
          COALESCE(SUM(sh."openingCash"), 0) AS "openingCash"
        FROM shifts sh
        WHERE ${storeScopeSql(actor, query.storeId, 'sh')}
          AND ${dateRangeSql(Prisma.sql`sh."openedAt"`, range)}
        GROUP BY 1, 2
      `,
    ]);

  const rows = new Map<string, DailySummaryAccumulator>();

  const ensure = (storeId: string, date: string): DailySummaryAccumulator => {
    const key = `${storeId}|${date}`;
    const existing = rows.get(key);

    if (existing) {
      return existing;
    }

    const created: DailySummaryAccumulator = {
      storeId,
      storeName: '',
      date,
      transactions: 0,
      totalSales: new Prisma.Decimal(0),
      discounts: new Prisma.Decimal(0),
      taxes: new Prisma.Decimal(0),
      changeAmount: new Prisma.Decimal(0),
      cashSales: new Prisma.Decimal(0),
      cardSales: new Prisma.Decimal(0),
      qrBankSales: new Prisma.Decimal(0),
      otherSales: new Prisma.Decimal(0),
      refunds: new Prisma.Decimal(0),
      cashRefunds: new Prisma.Decimal(0),
      refundTax: new Prisma.Decimal(0),
      refundCogs: new Prisma.Decimal(0),
      cogs: new Prisma.Decimal(0),
      expenses: new Prisma.Decimal(0),
      cashIn: new Prisma.Decimal(0),
      cashOut: new Prisma.Decimal(0),
      openingCash: new Prisma.Decimal(0),
    };

    rows.set(key, created);
    return created;
  };

  for (const row of salesRows) {
    const target = ensure(row.storeId, row.date);
    target.transactions = intValue(row.transactions);
    target.totalSales = decimalValue(row.totalSales);
    target.discounts = decimalValue(row.discounts);
    target.taxes = decimalValue(row.taxes);
    target.changeAmount = decimalValue(row.changeAmount);
  }

  for (const row of cogsRows) {
    ensure(row.storeId, row.date).cogs = decimalValue(row.cogs);
  }

  for (const row of refundRows) {
    const target = ensure(row.storeId, row.date);
    target.refunds = decimalValue(row.refunds);
    target.cashRefunds = decimalValue(row.cashRefunds);
    target.refundTax = decimalValue(row.refundTax);
    target.refundCogs = decimalValue(row.refundCogs);
  }

  for (const row of paymentRows) {
    const target = ensure(row.storeId, row.date);
    const amount = decimalValue(row.amount);

    if (row.method === 'CASH') {
      target.cashSales = target.cashSales.plus(amount);
    } else if (row.method === 'CARD') {
      target.cardSales = target.cardSales.plus(amount);
    } else if (row.method === 'QR_PAYMENT' || row.method === 'BANK_TRANSFER') {
      target.qrBankSales = target.qrBankSales.plus(amount);
    } else {
      target.otherSales = target.otherSales.plus(amount);
    }
  }

  for (const row of expenseRows) {
    ensure(row.storeId, row.date).expenses = decimalValue(row.expenses);
  }

  for (const row of cashRows) {
    const target = ensure(row.storeId, row.date);
    target.cashIn = decimalValue(row.cashIn);
    target.cashOut = decimalValue(row.cashOut);
  }

  for (const row of shiftRows) {
    ensure(row.storeId, row.date).openingCash = decimalValue(row.openingCash);
  }

  const storeIds = [...new Set([...rows.values()].map((row) => row.storeId))];
  const stores = storeIds.length
    ? await prisma.store.findMany({
        where: { id: { in: storeIds } },
        select: { id: true, name: true },
      })
    : [];
  const storeNameById = new Map(stores.map((store) => [store.id, store.name]));

  return {
    filters: {
      storeId: query.storeId ?? null,
      from: query.from ?? null,
      to: query.to ?? null,
      timezone: timeZone,
    },
    data: [...rows.values()]
      .map((row) => {
        const netSales = row.totalSales.minus(row.refunds);
        const tax = row.taxes.minus(row.refundTax);
        const revenueExcludingTax = netSales.minus(tax);
        const cogs = row.cogs.minus(row.refundCogs);
        const grossProfit = revenueExcludingTax.minus(cogs);
        const expectedCashBalance = row.openingCash
          .plus(row.cashSales)
          .minus(row.changeAmount)
          .plus(row.cashIn)
          .minus(row.cashOut)
          .minus(row.cashRefunds);

        return {
          storeId: row.storeId,
          storeName: storeNameById.get(row.storeId) ?? '',
          date: row.date,
          transactions: row.transactions,
          totalSales: money(row.totalSales),
          cashSales: money(row.cashSales),
          cardSales: money(row.cardSales),
          qrBankSales: money(row.qrBankSales),
          otherSales: money(row.otherSales),
          discounts: money(row.discounts),
          taxes: money(tax),
          refunds: money(row.refunds),
          netSales: money(netSales),
          expenses: money(row.expenses),
          cashIn: money(row.cashIn),
          cashOut: money(row.cashOut),
          openingCash: money(row.openingCash),
          expectedCashBalance: money(expectedCashBalance),
          cogs: money(cogs),
          grossProfit: money(grossProfit),
          netProfit: money(grossProfit.minus(row.expenses)),
        };
      })
      .sort((a, b) => b.date.localeCompare(a.date) || a.storeName.localeCompare(b.storeName)),
  };
}
