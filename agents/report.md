# Phase 4: Reports and Financial Management

Continue developing the existing POS backend. Before making changes, inspect the current project structure, Prisma schema, and implementations from Phases 1–3. Reuse existing models and conventions. Do not rebuild existing functionality or introduce unnecessary abstractions.

## 1. Reports

Implement these reports:

- **Sales Report:** Total sales, number of transactions, discounts, taxes, refunds, and net sales.
- **Product Sales Report:** Quantities sold, revenue, and best-selling products.
- **Category Sales Report:** Sales grouped by product category.
- **Profit Report:** Revenue, cost of goods sold, and gross profit.
- **Inventory Report:** Current stock by product and warehouse, low-stock products, and stock valuation.
- **Stock Movement Report:** Stock received, sold, transferred, adjusted, and returned.
- **Payment Report:** Payments grouped by payment method.
- **Cashier Report:** Sales, refunds, cash received, and shift performance per cashier.
- **Daily Sales Report:** Daily summaries by store.
- **Refund Report:** Refund totals, reasons, and refunded products.

All reports should support relevant filters:

- Date range
- Store
- Cashier
- Register
- Product
- Category
- Payment method

Only include filters that make sense for each report.

## 2. Financial Management

Add basic expense management:

- Expense categories
- Expenses
- Expense payment method
- Expense date
- Description and optional reference
- Store association
- User who recorded the expense

Provide CRUD APIs for expense categories and expenses, with appropriate permissions.

Calculate basic financial summaries:

- Gross sales
- Net sales
- Refunds
- Cost of goods sold
- Gross profit
- Expenses
- Net profit estimate

Clearly define the calculations and avoid counting refunds or discounts twice.

## 3. Daily Financial Summary

Provide a daily financial summary for each store, including:

- Total sales
- Cash sales
- Card sales
- QR/bank transfer sales
- Refunds
- Expenses
- Cash in and cash out
- Expected cash balance
- Gross profit
- Net profit estimate

Use existing cashier shift and cash movement records. Do not modify historical transactions when generating summaries.

## 4. Data Accuracy

- Use Decimal for all monetary calculations.
- Store transaction dates in UTC and calculate report date boundaries using the store's configured timezone.
- Use historical product cost and price snapshots from sale items where available.
- Use stored tax and discount snapshots rather than current product or tax settings.
- Calculate refunds using actual refund records.
- Do not calculate profit using current product prices or current product costs.
- Do not use JavaScript floating-point arithmetic for financial calculations.

## 5. API Requirements

Create REST API endpoints for each report and financial summary.

Examples:

- `GET /api/reports/sales`
- `GET /api/reports/products`
- `GET /api/reports/categories`
- `GET /api/reports/profit`
- `GET /api/reports/inventory`
- `GET /api/reports/stock-movements`
- `GET /api/reports/payments`
- `GET /api/reports/cashiers`
- `GET /api/reports/refunds`
- `GET /api/reports/daily-summary`
- `GET /api/expenses`
- `POST /api/expenses`
- `GET /api/expenses/:id`
- `PATCH /api/expenses/:id`
- `DELETE /api/expenses/:id`

Use pagination where appropriate and validate query parameters with Zod.

## 6. Performance

- Use database aggregation and grouping for reports.
- Avoid loading large transaction datasets into memory.
- Add database indexes where report queries need them.
- Keep report endpoints read-only.
- Avoid unnecessary caching or complicated reporting infrastructure.

## 7. Permissions

Add appropriate permissions, such as:

- `reports.view`
- `reports.profit.view`
- `expenses.view`
- `expenses.create`
- `expenses.update`
- `expenses.delete`

Enforce store-level access using the existing authorization system.

## 8. Testing

Write tests for:

- Sales totals and date filters.
- Refund calculations.
- Profit calculations using historical costs.
- Payment method summaries.
- Inventory valuation.
- Expense creation and updates.
- Daily financial summaries.
- Store-level report access.
- Users without report permissions.

## Important Instructions

- Keep the existing modular monolith architecture.
- Reuse the existing database schema wherever possible.
- Do not duplicate sales, payment, inventory, or refund data.
- Do not change existing checkout or inventory workflows unless a genuine issue prevents accurate reporting.
- Do not add accounting complexity such as a full double-entry accounting system.
- Keep the implementation simple, maintainable, and suitable for a real POS system.

At the end, provide a summary of implemented features, API endpoints, database changes, and tests. Ensure all tests pass.
