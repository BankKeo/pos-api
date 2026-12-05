import { Router } from 'express';

import { authenticate } from '../../middleware/authenticate.js';
import { requirePermission } from '../../middleware/authorize.js';
import { validateQuery } from '../../middleware/validate.js';
import * as reportController from './report.controller.js';
import {
  cashierReportQuerySchema,
  categorySalesQuerySchema,
  dailySalesQuerySchema,
  dailySummaryQuerySchema,
  financialSummaryQuerySchema,
  inventoryReportQuerySchema,
  paymentReportQuerySchema,
  productSalesQuerySchema,
  profitReportQuerySchema,
  refundReportQuerySchema,
  salesReportQuerySchema,
  stockMovementReportQuerySchema,
} from './report.schemas.js';

export const reportRouter = Router();

reportRouter.use(authenticate);

reportRouter.get(
  '/sales',
  requirePermission('reports.view'),
  validateQuery(salesReportQuerySchema),
  reportController.sales,
);
reportRouter.get(
  '/products',
  requirePermission('reports.view'),
  validateQuery(productSalesQuerySchema),
  reportController.products,
);
reportRouter.get(
  '/categories',
  requirePermission('reports.view'),
  validateQuery(categorySalesQuerySchema),
  reportController.categories,
);
reportRouter.get(
  '/profit',
  requirePermission('reports.profit.view'),
  validateQuery(profitReportQuerySchema),
  reportController.profit,
);
reportRouter.get(
  '/inventory',
  requirePermission('reports.view'),
  validateQuery(inventoryReportQuerySchema),
  reportController.inventory,
);
reportRouter.get(
  '/stock-movements',
  requirePermission('reports.view'),
  validateQuery(stockMovementReportQuerySchema),
  reportController.stockMovements,
);
reportRouter.get(
  '/payments',
  requirePermission('reports.view'),
  validateQuery(paymentReportQuerySchema),
  reportController.payments,
);
reportRouter.get(
  '/cashiers',
  requirePermission('reports.view'),
  validateQuery(cashierReportQuerySchema),
  reportController.cashiers,
);
reportRouter.get(
  '/refunds',
  requirePermission('reports.view'),
  validateQuery(refundReportQuerySchema),
  reportController.refunds,
);
reportRouter.get(
  '/daily-sales',
  requirePermission('reports.view'),
  validateQuery(dailySalesQuerySchema),
  reportController.dailySales,
);
reportRouter.get(
  '/financial-summary',
  requirePermission('reports.profit.view'),
  validateQuery(financialSummaryQuerySchema),
  reportController.financialSummary,
);
reportRouter.get(
  '/daily-summary',
  requirePermission('reports.profit.view'),
  validateQuery(dailySummaryQuerySchema),
  reportController.dailySummary,
);
