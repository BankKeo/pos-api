import { randomUUID } from 'node:crypto';

import cors, { type CorsOptions } from 'cors';
import express from 'express';
import helmet from 'helmet';
import { pinoHttp } from 'pino-http';
import swaggerUi from 'swagger-ui-express';

import { env } from './config/env.js';
import { logger } from './config/logger.js';
import { openApiDocument } from './config/swagger.js';
import { errorHandler } from './middleware/error-handler.js';
import { notFound } from './middleware/not-found.js';
import { apiRateLimiter } from './middleware/rate-limit.js';
import { auditLogRouter } from './modules/audit-logs/audit-log.routes.js';
import { authRouter } from './modules/auth/auth.routes.js';
import { brandRouter } from './modules/brands/brand.routes.js';
import { categoryRouter } from './modules/categories/category.routes.js';
import { customerRouter } from './modules/customers/customer.routes.js';
import { cashTransactionRouter } from './modules/cash-transactions/cash-transaction.routes.js';
import { discountRouter } from './modules/discounts/discount.routes.js';
import { expenseCategoryRouter } from './modules/expense-categories/expense-category.routes.js';
import { expenseRouter } from './modules/expenses/expense.routes.js';
import { goodsReceiptRouter } from './modules/goods-receipts/goods-receipt.routes.js';
import { healthRouter } from './modules/health/health.routes.js';
import { heldSaleRouter } from './modules/held-sales/held-sale.routes.js';
import { stockRouter } from './modules/inventory/stock.routes.js';
import { paymentRouter } from './modules/payments/payment.routes.js';
import { permissionRouter } from './modules/permissions/permission.routes.js';
import { productRouter } from './modules/products/product.routes.js';
import { purchaseOrderRouter } from './modules/purchase-orders/purchase-order.routes.js';
import { receiptRouter } from './modules/receipts/receipt.routes.js';
import { refundRouter } from './modules/refunds/refund.routes.js';
import { registerRouter } from './modules/registers/register.routes.js';
import { reportRouter } from './modules/reports/report.routes.js';
import { roleRouter } from './modules/roles/role.routes.js';
import { saleRouter } from './modules/sales/sale.routes.js';
import { settingRouter } from './modules/settings/setting.routes.js';
import { shiftRouter } from './modules/shifts/shift.routes.js';
import { stockAdjustmentRouter } from './modules/stock-adjustments/stock-adjustment.routes.js';
import { stockCountRouter } from './modules/stock-counts/stock-count.routes.js';
import { stockMovementRouter } from './modules/stock-movements/stock-movement.routes.js';
import { stockTransferRouter } from './modules/stock-transfers/stock-transfer.routes.js';
import { storeRouter } from './modules/stores/store.routes.js';
import { supplierRouter } from './modules/suppliers/supplier.routes.js';
import { taxRouter } from './modules/taxes/tax.routes.js';
import { unitRouter } from './modules/units/unit.routes.js';
import { userRouter } from './modules/users/user.routes.js';
import { warehouseRouter } from './modules/warehouses/warehouse.routes.js';
import { AppError } from './utils/app-error.js';

export const app = express();

app.disable('x-powered-by');

app.use(helmet());

app.use(
  pinoHttp({
    logger,
    genReqId: (req, res) => {
      const incomingId = req.headers['x-request-id'];
      const requestId =
        typeof incomingId === 'string' && incomingId.length > 0 && incomingId.length <= 128
          ? incomingId
          : randomUUID();

      res.setHeader('X-Request-Id', requestId);
      return requestId;
    },
    customLogLevel: (_req, res, error) => {
      if (error || res.statusCode >= 500) return 'error';
      if (res.statusCode >= 400) return 'warn';
      return 'info';
    },
    autoLogging: {
      ignore: (req) => req.url === '/health' || req.url === '/ready',
    },
  }),
);

const corsOptions: CorsOptions = {
  origin(origin, callback) {
    if (!origin || env.CORS_ORIGINS.includes(origin)) {
      callback(null, true);
      return;
    }

    callback(new AppError(403, 'Origin not allowed by CORS', 'CORS_NOT_ALLOWED'));
  },
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization', 'X-Request-Id'],
  exposedHeaders: ['X-Request-Id', 'RateLimit', 'RateLimit-Policy'],
  maxAge: 86400,
};

app.use(cors(corsOptions));
app.use(express.json({ limit: '100kb' }));

app.use('/api/v1', apiRateLimiter);
app.use(healthRouter);
app.use('/api/v1/auth', authRouter);
app.use('/api/v1/stores', storeRouter);
app.use('/api/v1/users', userRouter);
app.use('/api/v1/roles', roleRouter);
app.use('/api/v1/permissions', permissionRouter);
app.use('/api/v1/customers', customerRouter);
app.use('/api/v1/suppliers', supplierRouter);
app.use('/api/v1/categories', categoryRouter);
app.use('/api/v1/brands', brandRouter);
app.use('/api/v1/units', unitRouter);
app.use('/api/v1/products', productRouter);
app.use('/api/v1/taxes', taxRouter);
app.use('/api/v1/settings', settingRouter);
app.use('/api/v1/audit-logs', auditLogRouter);
app.use('/api/v1/warehouses', warehouseRouter);
app.use('/api/v1/inventory', stockRouter);
app.use('/api/v1/stock-movements', stockMovementRouter);
app.use('/api/v1/stock-adjustments', stockAdjustmentRouter);
app.use('/api/v1/purchase-orders', purchaseOrderRouter);
app.use('/api/v1/goods-receipts', goodsReceiptRouter);
app.use('/api/v1/stock-transfers', stockTransferRouter);
app.use('/api/v1/stock-counts', stockCountRouter);
app.use('/api/v1/registers', registerRouter);
app.use('/api/v1/shifts', shiftRouter);
app.use('/api/v1/sales', saleRouter);
app.use('/api/v1/payments', paymentRouter);
app.use('/api/v1/discounts', discountRouter);
app.use('/api/v1/refunds', refundRouter);
app.use('/api/v1/receipts', receiptRouter);
app.use('/api/v1/cash-transactions', cashTransactionRouter);
app.use('/api/v1/held-sales', heldSaleRouter);
app.use('/api/v1/reports', reportRouter);
app.use('/api/v1/expense-categories', expenseCategoryRouter);
app.use('/api/v1/expenses', expenseRouter);

const docsCsp = helmet.contentSecurityPolicy({
  directives: {
    defaultSrc: ["'self'"],
    scriptSrc: ["'self'", "'unsafe-inline'"],
    styleSrc: ["'self'", "'unsafe-inline'"],
    imgSrc: ["'self'", 'data:'],
    fontSrc: ["'self'", 'data:'],
  },
});

app.use(
  '/docs',
  docsCsp,
  swaggerUi.serve,
  swaggerUi.setup(openApiDocument, { customSiteTitle: 'Coffee POS API docs' }),
);

app.get('/docs.json', (_req, res) => {
  res.status(200).json(openApiDocument);
});

app.use(notFound);
app.use(errorHandler);
