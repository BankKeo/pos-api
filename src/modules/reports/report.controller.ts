import type { Request, Response } from 'express';

import { AppError } from '../../utils/app-error.js';
import * as reportService from './report.service.js';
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

function actor(req: Request) {
  if (!req.user) {
    throw new AppError(401, 'Authentication required', 'UNAUTHORIZED');
  }
  return req.user;
}

export async function sales(req: Request, res: Response): Promise<void> {
  const result = await reportService.getSalesReport(
    actor(req),
    req.validatedQuery as SalesReportQuery,
  );
  res.status(200).json({ data: result });
}

export async function products(req: Request, res: Response): Promise<void> {
  const result = await reportService.getProductSalesReport(
    actor(req),
    req.validatedQuery as ProductSalesQuery,
  );
  res.status(200).json(result);
}

export async function categories(req: Request, res: Response): Promise<void> {
  const result = await reportService.getCategorySalesReport(
    actor(req),
    req.validatedQuery as CategorySalesQuery,
  );
  res.status(200).json({ data: result });
}

export async function profit(req: Request, res: Response): Promise<void> {
  const result = await reportService.getProfitReport(
    actor(req),
    req.validatedQuery as ProfitReportQuery,
  );
  res.status(200).json({ data: result });
}

export async function inventory(req: Request, res: Response): Promise<void> {
  const result = await reportService.getInventoryReport(
    actor(req),
    req.validatedQuery as InventoryReportQuery,
  );
  res.status(200).json(result);
}

export async function stockMovements(req: Request, res: Response): Promise<void> {
  const result = await reportService.getStockMovementReport(
    actor(req),
    req.validatedQuery as StockMovementReportQuery,
  );
  res.status(200).json({ data: result });
}

export async function payments(req: Request, res: Response): Promise<void> {
  const result = await reportService.getPaymentReport(
    actor(req),
    req.validatedQuery as PaymentReportQuery,
  );
  res.status(200).json({ data: result });
}

export async function cashiers(req: Request, res: Response): Promise<void> {
  const result = await reportService.getCashierReport(
    actor(req),
    req.validatedQuery as CashierReportQuery,
  );
  res.status(200).json({ data: result });
}

export async function refunds(req: Request, res: Response): Promise<void> {
  const result = await reportService.getRefundReport(
    actor(req),
    req.validatedQuery as RefundReportQuery,
  );
  res.status(200).json({ data: result });
}

export async function dailySales(req: Request, res: Response): Promise<void> {
  const result = await reportService.getDailySalesReport(
    actor(req),
    req.validatedQuery as DailySalesQuery,
  );
  res.status(200).json({ data: result });
}

export async function financialSummary(req: Request, res: Response): Promise<void> {
  const result = await reportService.getFinancialSummary(
    actor(req),
    req.validatedQuery as FinancialSummaryQuery,
  );
  res.status(200).json({ data: result });
}

export async function dailySummary(req: Request, res: Response): Promise<void> {
  const result = await reportService.getDailyFinancialSummary(
    actor(req),
    req.validatedQuery as DailySummaryQuery,
  );
  res.status(200).json({ data: result });
}
