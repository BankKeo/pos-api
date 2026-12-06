# Coffee POS API

Backend API for a coffee shop point-of-sale system. Built as a modular monolith with
Express, PostgreSQL/Prisma, Zod and TypeScript.

Phase 1 (core management) is implemented: stores, users, roles, permissions, customers,
suppliers, categories, brands, units, products, taxes, settings and an administrative audit
log. Authentication uses Argon2id passwords, short-lived access tokens and rotating refresh
tokens. Authorization is permission-based and store access is enforced on the server.

Phase 2 (inventory management) adds warehouses, per-warehouse stock balances, permanent stock
movements, stock adjustments, purchase orders, partial goods receiving, warehouse transfers and
physical stock counts. Every stock change is transactional and recorded in the movement history.

Phase 3 (POS operations) adds registers, sales with line and order discounts, split payments,
refunds, receipts, cash in/out, held sales and sale voiding. Checkout is atomic: stock is
deducted, SALE movements are written and payments are recorded in the same database
transaction.

Phase 4 (reports and financial management) adds sales, product, category, profit, inventory,
stock movement, payment, cashier, refund and daily reports plus expense categories and expenses.
Reports use database aggregation, historical sale item cost/tax snapshots and the store's
timezone for date boundaries. Financial summaries separate gross sales, refunds, net sales,
cost of goods sold, gross profit, expenses and an estimated net profit.

## Requirements

- Node.js 22.12+ (Node 24 LTS recommended; see `.nvmrc`)
- npm
- Docker (for the local PostgreSQL container)

## Quick start

```bash
# 1. Install dependencies
npm install

# 2. Create your local environment file
cp .env.example .env

# 3. Generate two different JWT secrets and put them in .env
openssl rand -hex 32
openssl rand -hex 32

# 4. Start PostgreSQL
docker compose up -d db

# 5. Generate the Prisma client, apply migrations and seed the database
npm run db:generate
npm run db:migrate
npm run db:seed

# 6. Run the API with hot reload
npm run dev
```

The API listens on `http://localhost:3000` by default.

- Swagger UI: `http://localhost:3000/docs`
- OpenAPI JSON: `http://localhost:3000/docs.json`
- Liveness: `http://localhost:3000/health`
- Readiness (checks PostgreSQL): `http://localhost:3000/ready`

The seeded administrator credentials come from `SEED_ADMIN_EMAIL`, `SEED_ADMIN_USERNAME` and
`SEED_ADMIN_PASSWORD` in `.env`. Change them before seeding anything other than a local
database. The seed also creates the system roles, permissions, default units, global settings
and a sample store.

## Run with Docker

The included `Dockerfile` builds a production image, and `docker-compose.yml` runs PostgreSQL,
applies migrations, optionally seeds, and starts the API.

```bash
# Build and start the full stack (PostgreSQL + migrations/seed + API)
docker compose up -d --build

# Follow logs or check status
docker compose logs -f api
docker compose ps

# Stop everything (keep data)
docker compose down

# Stop everything and delete the database volume
docker compose down -v
```

The API is published on <http://localhost:3000>. The `migrate` service runs
`prisma migrate deploy` on every start and seeds the database when `SEED_ON_START=true`
(the default). Set `SEED_ON_START=false` to skip seeding.

Compose reads `.env` for interpolation when present. Useful overrides:

| Variable                                   | Default                 | Description                                   |
| ------------------------------------------ | ----------------------- | --------------------------------------------- |
| `API_PORT`                                 | `3000`                  | Host port for the API container               |
| `POSTGRES_PORT`                            | `5432`                  | Host port for PostgreSQL                      |
| `SEED_ON_START`                            | `true`                  | Run the seed after migrations                 |
| `JWT_ACCESS_SECRET` / `JWT_REFRESH_SECRET` | dev defaults            | Override with real secrets outside local use  |
| `CORS_ORIGINS`                             | `http://localhost:5173` | Comma-separated browser origins, no wildcards |

For local development, `docker compose up -d db` starts only PostgreSQL; then run the API on
the host with `npm run dev`.

## Environment

| Variable                    | Required | Default                  | Description                                            |
| --------------------------- | :------: | ------------------------ | ------------------------------------------------------ |
| `NODE_ENV`                  |    no    | `development`            | `development`, `test`, or `production`                 |
| `PORT`                      |    no    | `3000`                   | HTTP port                                              |
| `LOG_LEVEL`                 |    no    | `info`                   | Pino log level (`silent` disables logs)                |
| `DATABASE_URL`              |   yes    | —                        | PostgreSQL connection string                           |
| `JWT_ACCESS_SECRET`         |   yes    | —                        | Access token secret, at least 32 characters            |
| `JWT_REFRESH_SECRET`        |   yes    | —                        | Refresh token secret, different from the access secret |
| `JWT_ACCESS_TTL_SECONDS`    |    no    | `900`                    | Access token lifetime (15 minutes)                     |
| `JWT_REFRESH_TTL_SECONDS`   |    no    | `604800`                 | Refresh token lifetime (7 days)                        |
| `CORS_ORIGINS`              |    no    | `http://localhost:5173`  | Comma-separated allowed origins, no wildcards          |
| `RATE_LIMIT_WINDOW_MS`      |    no    | `900000`                 | General API rate-limit window (15 minutes)             |
| `RATE_LIMIT_MAX`            |    no    | `300`                    | General API requests per window                        |
| `AUTH_RATE_LIMIT_WINDOW_MS` |    no    | `900000`                 | Authentication rate-limit window                       |
| `AUTH_RATE_LIMIT_MAX`       |    no    | `10`                     | Authentication attempts per window                     |
| `SEED_ADMIN_EMAIL`          |    no    | `admin@coffee-pos.local` | Seed admin email                                       |
| `SEED_ADMIN_USERNAME`       |    no    | `admin`                  | Seed admin username                                    |
| `SEED_ADMIN_PASSWORD`       |   seed   | —                        | Seed admin password, at least 12 characters            |
| `SEED_ADMIN_NAME`           |    no    | `Store Admin`            | Seed admin display name                                |
| `SEED_STORE_CODE`           |    no    | `MAIN`                   | Sample store code                                      |
| `SEED_STORE_NAME`           |    no    | `Main Store`             | Sample store name                                      |

Never commit `.env`. `.env.example` documents all supported variables.

## API

All API routes are versioned under `/api/v1`. Success bodies use a `data` envelope (list
endpoints add `meta`). Errors use:

```json
{
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Validation failed",
    "requestId": "8a2f...",
    "details": [{ "path": "email", "message": "Invalid email address" }]
  }
}
```

| Method | Path                                    | Auth       | Description                               |
| ------ | --------------------------------------- | ---------- | ----------------------------------------- |
| GET    | `/health`                               | No         | Liveness probe                            |
| GET    | `/ready`                                | No         | Readiness probe (PostgreSQL connectivity) |
| POST   | `/api/v1/auth/login`                    | No         | Email/password login                      |
| POST   | `/api/v1/auth/refresh`                  | No         | Rotate refresh token, issue new pair      |
| POST   | `/api/v1/auth/logout`                   | No         | Revoke a refresh token                    |
| GET    | `/api/v1/auth/me`                       | Bearer JWT | Current user with roles and permissions   |
| POST   | `/api/v1/auth/change-password`          | Bearer JWT | Change own password                       |
| GET    | `/api/v1/stores`                        | Bearer JWT | List stores                               |
| POST   | `/api/v1/stores`                        | Bearer JWT | Create store                              |
| GET    | `/api/v1/stores/:id`                    | Bearer JWT | Store detail                              |
| PATCH  | `/api/v1/stores/:id`                    | Bearer JWT | Update store                              |
| DELETE | `/api/v1/stores/:id`                    | Bearer JWT | Delete an unused store                    |
| POST   | `/api/v1/stores/:id/activate`           | Bearer JWT | Activate store                            |
| POST   | `/api/v1/stores/:id/deactivate`         | Bearer JWT | Deactivate store                          |
| GET    | `/api/v1/users`                         | Bearer JWT | List users                                |
| POST   | `/api/v1/users`                         | Bearer JWT | Create user                               |
| GET    | `/api/v1/users/:id`                     | Bearer JWT | User detail                               |
| PATCH  | `/api/v1/users/:id`                     | Bearer JWT | Update user, roles and stores             |
| DELETE | `/api/v1/users/:id`                     | Bearer JWT | Delete user                               |
| POST   | `/api/v1/users/:id/activate`            | Bearer JWT | Activate user                             |
| POST   | `/api/v1/users/:id/deactivate`          | Bearer JWT | Deactivate user                           |
| PATCH  | `/api/v1/users/:id/password`            | Bearer JWT | Reset a user password                     |
| GET    | `/api/v1/roles`                         | Bearer JWT | List roles                                |
| POST   | `/api/v1/roles`                         | Bearer JWT | Create custom role                        |
| GET    | `/api/v1/roles/:id`                     | Bearer JWT | Role detail                               |
| PATCH  | `/api/v1/roles/:id`                     | Bearer JWT | Update role                               |
| DELETE | `/api/v1/roles/:id`                     | Bearer JWT | Delete custom role                        |
| PUT    | `/api/v1/roles/:id/permissions`         | Bearer JWT | Replace role permissions                  |
| GET    | `/api/v1/permissions`                   | Bearer JWT | List permissions                          |
| POST   | `/api/v1/permissions`                   | Bearer JWT | Create permission                         |
| GET    | `/api/v1/permissions/:id`               | Bearer JWT | Permission detail                         |
| PATCH  | `/api/v1/permissions/:id`               | Bearer JWT | Update permission                         |
| DELETE | `/api/v1/permissions/:id`               | Bearer JWT | Delete unused permission                  |
| GET    | `/api/v1/customers`                     | Bearer JWT | List customers                            |
| POST   | `/api/v1/customers`                     | Bearer JWT | Create customer                           |
| GET    | `/api/v1/customers/:id`                 | Bearer JWT | Customer detail                           |
| PATCH  | `/api/v1/customers/:id`                 | Bearer JWT | Update customer                           |
| DELETE | `/api/v1/customers/:id`                 | Bearer JWT | Delete customer                           |
| POST   | `/api/v1/customers/:id/activate`        | Bearer JWT | Activate customer                         |
| POST   | `/api/v1/customers/:id/deactivate`      | Bearer JWT | Deactivate customer                       |
| GET    | `/api/v1/suppliers`                     | Bearer JWT | List suppliers                            |
| POST   | `/api/v1/suppliers`                     | Bearer JWT | Create supplier                           |
| GET    | `/api/v1/suppliers/:id`                 | Bearer JWT | Supplier detail                           |
| PATCH  | `/api/v1/suppliers/:id`                 | Bearer JWT | Update supplier                           |
| DELETE | `/api/v1/suppliers/:id`                 | Bearer JWT | Delete supplier                           |
| POST   | `/api/v1/suppliers/:id/activate`        | Bearer JWT | Activate supplier                         |
| POST   | `/api/v1/suppliers/:id/deactivate`      | Bearer JWT | Deactivate supplier                       |
| GET    | `/api/v1/categories`                    | Bearer JWT | List categories                           |
| POST   | `/api/v1/categories`                    | Bearer JWT | Create category                           |
| GET    | `/api/v1/categories/:id`                | Bearer JWT | Category detail with children             |
| PATCH  | `/api/v1/categories/:id`                | Bearer JWT | Update category parent                    |
| DELETE | `/api/v1/categories/:id`                | Bearer JWT | Delete an unused category                 |
| POST   | `/api/v1/categories/:id/activate`       | Bearer JWT | Activate category                         |
| POST   | `/api/v1/categories/:id/deactivate`     | Bearer JWT | Deactivate category                       |
| GET    | `/api/v1/brands`                        | Bearer JWT | List brands                               |
| POST   | `/api/v1/brands`                        | Bearer JWT | Create brand                              |
| GET    | `/api/v1/brands/:id`                    | Bearer JWT | Brand detail                              |
| PATCH  | `/api/v1/brands/:id`                    | Bearer JWT | Update brand                              |
| DELETE | `/api/v1/brands/:id`                    | Bearer JWT | Delete an unused brand                    |
| POST   | `/api/v1/brands/:id/activate`           | Bearer JWT | Activate brand                            |
| POST   | `/api/v1/brands/:id/deactivate`         | Bearer JWT | Deactivate brand                          |
| GET    | `/api/v1/units`                         | Bearer JWT | List units                                |
| POST   | `/api/v1/units`                         | Bearer JWT | Create unit                               |
| GET    | `/api/v1/units/:id`                     | Bearer JWT | Unit detail                               |
| PATCH  | `/api/v1/units/:id`                     | Bearer JWT | Update unit                               |
| DELETE | `/api/v1/units/:id`                     | Bearer JWT | Delete an unused unit                     |
| POST   | `/api/v1/units/:id/activate`            | Bearer JWT | Activate unit                             |
| POST   | `/api/v1/units/:id/deactivate`          | Bearer JWT | Deactivate unit                           |
| GET    | `/api/v1/products`                      | Bearer JWT | List products                             |
| POST   | `/api/v1/products`                      | Bearer JWT | Create product                            |
| GET    | `/api/v1/products/:id`                  | Bearer JWT | Product detail                            |
| PATCH  | `/api/v1/products/:id`                  | Bearer JWT | Update product                            |
| DELETE | `/api/v1/products/:id`                  | Bearer JWT | Delete product                            |
| POST   | `/api/v1/products/:id/activate`         | Bearer JWT | Activate product                          |
| POST   | `/api/v1/products/:id/deactivate`       | Bearer JWT | Deactivate product                        |
| GET    | `/api/v1/taxes`                         | Bearer JWT | List taxes                                |
| POST   | `/api/v1/taxes`                         | Bearer JWT | Create tax                                |
| GET    | `/api/v1/taxes/:id`                     | Bearer JWT | Tax detail                                |
| PATCH  | `/api/v1/taxes/:id`                     | Bearer JWT | Update tax                                |
| DELETE | `/api/v1/taxes/:id`                     | Bearer JWT | Delete an unused tax                      |
| POST   | `/api/v1/taxes/:id/activate`            | Bearer JWT | Activate tax                              |
| POST   | `/api/v1/taxes/:id/deactivate`          | Bearer JWT | Deactivate tax                            |
| GET    | `/api/v1/settings`                      | Bearer JWT | Global settings                           |
| PUT    | `/api/v1/settings`                      | Bearer JWT | Update global settings                    |
| GET    | `/api/v1/settings/stores/:storeId`      | Bearer JWT | Global + store settings                   |
| PUT    | `/api/v1/settings/stores/:storeId`      | Bearer JWT | Update store settings                     |
| GET    | `/api/v1/audit-logs`                    | Bearer JWT | Administrative audit log                  |
| GET    | `/api/v1/warehouses`                    | Bearer JWT | List warehouses                           |
| POST   | `/api/v1/warehouses`                    | Bearer JWT | Create warehouse                          |
| GET    | `/api/v1/warehouses/:id`                | Bearer JWT | Warehouse detail                          |
| PATCH  | `/api/v1/warehouses/:id`                | Bearer JWT | Update warehouse                          |
| DELETE | `/api/v1/warehouses/:id`                | Bearer JWT | Delete an unused warehouse                |
| POST   | `/api/v1/warehouses/:id/activate`       | Bearer JWT | Activate warehouse                        |
| POST   | `/api/v1/warehouses/:id/deactivate`     | Bearer JWT | Deactivate warehouse                      |
| GET    | `/api/v1/inventory`                     | Bearer JWT | List stock balances                       |
| GET    | `/api/v1/inventory/:productId`          | Bearer JWT | Stock balances for one product            |
| GET    | `/api/v1/inventory/warehouse/:id`       | Bearer JWT | Stock balances for one warehouse          |
| GET    | `/api/v1/inventory/low-stock`           | Bearer JWT | Low-stock query                           |
| GET    | `/api/v1/stock-movements`               | Bearer JWT | List stock movements                      |
| GET    | `/api/v1/stock-movements/:id`           | Bearer JWT | Stock movement detail                     |
| GET    | `/api/v1/stock-adjustments`             | Bearer JWT | List stock adjustments                    |
| POST   | `/api/v1/stock-adjustments`             | Bearer JWT | Create stock adjustment draft             |
| GET    | `/api/v1/stock-adjustments/:id`         | Bearer JWT | Stock adjustment detail                   |
| PATCH  | `/api/v1/stock-adjustments/:id`         | Bearer JWT | Update a draft adjustment                 |
| POST   | `/api/v1/stock-adjustments/:id/approve` | Bearer JWT | Approve and apply adjustment              |
| POST   | `/api/v1/stock-adjustments/:id/cancel`  | Bearer JWT | Cancel a draft adjustment                 |
| GET    | `/api/v1/purchase-orders`               | Bearer JWT | List purchase orders                      |
| POST   | `/api/v1/purchase-orders`               | Bearer JWT | Create purchase order                     |
| GET    | `/api/v1/purchase-orders/:id`           | Bearer JWT | Purchase order detail                     |
| PATCH  | `/api/v1/purchase-orders/:id`           | Bearer JWT | Update a draft purchase order             |
| POST   | `/api/v1/purchase-orders/:id/approve`   | Bearer JWT | Approve purchase order                    |
| POST   | `/api/v1/purchase-orders/:id/cancel`    | Bearer JWT | Cancel purchase order                     |
| GET    | `/api/v1/goods-receipts`                | Bearer JWT | List goods receipts                       |
| POST   | `/api/v1/goods-receipts`                | Bearer JWT | Create goods receipt draft                |
| GET    | `/api/v1/goods-receipts/:id`            | Bearer JWT | Goods receipt detail                      |
| POST   | `/api/v1/goods-receipts/:id/complete`   | Bearer JWT | Receive stock and update the order        |
| GET    | `/api/v1/stock-transfers`               | Bearer JWT | List stock transfers                      |
| POST   | `/api/v1/stock-transfers`               | Bearer JWT | Create stock transfer                     |
| GET    | `/api/v1/stock-transfers/:id`           | Bearer JWT | Stock transfer detail                     |
| POST   | `/api/v1/stock-transfers/:id/approve`   | Bearer JWT | Approve stock transfer                    |
| POST   | `/api/v1/stock-transfers/:id/complete`  | Bearer JWT | Complete stock transfer                   |
| POST   | `/api/v1/stock-transfers/:id/cancel`    | Bearer JWT | Cancel stock transfer                     |
| GET    | `/api/v1/stock-counts`                  | Bearer JWT | List stock counts                         |
| POST   | `/api/v1/stock-counts`                  | Bearer JWT | Start a stock count                       |
| GET    | `/api/v1/stock-counts/:id`              | Bearer JWT | Stock count detail                        |
| PATCH  | `/api/v1/stock-counts/:id`              | Bearer JWT | Record counted quantities                 |
| POST   | `/api/v1/stock-counts/:id/approve`      | Bearer JWT | Approve and apply count differences       |
| POST   | `/api/v1/stock-counts/:id/cancel`       | Bearer JWT | Cancel an open stock count                |
| GET    | `/api/v1/registers`                     | Bearer JWT | List registers                            |
| POST   | `/api/v1/registers`                     | Bearer JWT | Create register                           |
| GET    | `/api/v1/registers/:id`                 | Bearer JWT | Register detail                           |
| PATCH  | `/api/v1/registers/:id`                 | Bearer JWT | Update register                           |
| DELETE | `/api/v1/registers/:id`                 | Bearer JWT | Delete an unused register                 |
| POST   | `/api/v1/registers/:id/activate`        | Bearer JWT | Activate register                         |
| POST   | `/api/v1/registers/:id/deactivate`      | Bearer JWT | Deactivate register                       |
| GET    | `/api/v1/sales`                         | Bearer JWT | List sales                                |
| POST   | `/api/v1/sales`                         | Bearer JWT | Complete a sale and take payment          |
| GET    | `/api/v1/sales/:id`                     | Bearer JWT | Sale detail                               |
| POST   | `/api/v1/sales/:id/void`                | Bearer JWT | Void a completed sale                     |
| GET    | `/api/v1/payments`                      | Bearer JWT | List payments                             |
| GET    | `/api/v1/payments/:id`                  | Bearer JWT | Payment detail                            |
| GET    | `/api/v1/discounts`                     | Bearer JWT | List discounts                            |
| POST   | `/api/v1/discounts`                     | Bearer JWT | Create discount                           |
| GET    | `/api/v1/discounts/:id`                 | Bearer JWT | Discount detail                           |
| PATCH  | `/api/v1/discounts/:id`                 | Bearer JWT | Update discount                           |
| POST   | `/api/v1/discounts/:id/activate`        | Bearer JWT | Activate discount                         |
| POST   | `/api/v1/discounts/:id/deactivate`      | Bearer JWT | Deactivate discount                       |
| GET    | `/api/v1/refunds`                       | Bearer JWT | List refunds                              |
| POST   | `/api/v1/refunds`                       | Bearer JWT | Create refund draft                       |
| GET    | `/api/v1/refunds/:id`                   | Bearer JWT | Refund detail                             |
| POST   | `/api/v1/refunds/:id/complete`          | Bearer JWT | Complete refund and restore stock         |
| POST   | `/api/v1/refunds/:id/cancel`            | Bearer JWT | Cancel refund draft                       |
| GET    | `/api/v1/receipts/:saleId`              | Bearer JWT | Retrieve or reprint a sale receipt        |
| POST   | `/api/v1/cash-transactions`             | Bearer JWT | Record cash in or cash out                |
| GET    | `/api/v1/cash-transactions`             | Bearer JWT | List cash transactions                    |
| GET    | `/api/v1/cash-transactions/:id`         | Bearer JWT | Cash transaction detail                   |
| GET    | `/api/v1/held-sales`                    | Bearer JWT | List held sales                           |
| POST   | `/api/v1/held-sales`                    | Bearer JWT | Hold an unfinished sale                   |
| GET    | `/api/v1/held-sales/:id`                | Bearer JWT | Held sale detail                          |
| PATCH  | `/api/v1/held-sales/:id`                | Bearer JWT | Update a held sale                        |
| POST   | `/api/v1/held-sales/:id/resume`         | Bearer JWT | Resume a held sale                        |
| POST   | `/api/v1/held-sales/:id/cancel`         | Bearer JWT | Cancel a held sale                        |
| GET    | `/api/v1/reports/sales`                 | Bearer JWT | Sales report                              |
| GET    | `/api/v1/reports/products`              | Bearer JWT | Product sales report                      |
| GET    | `/api/v1/reports/categories`            | Bearer JWT | Category sales report                     |
| GET    | `/api/v1/reports/profit`                | Bearer JWT | Profit report                             |
| GET    | `/api/v1/reports/inventory`             | Bearer JWT | Inventory valuation report                |
| GET    | `/api/v1/reports/stock-movements`       | Bearer JWT | Stock movement report                     |
| GET    | `/api/v1/reports/payments`              | Bearer JWT | Payment method report                     |
| GET    | `/api/v1/reports/cashiers`              | Bearer JWT | Cashier performance report                |
| GET    | `/api/v1/reports/refunds`               | Bearer JWT | Refund report                             |
| GET    | `/api/v1/reports/daily-sales`           | Bearer JWT | Daily sales by store                      |
| GET    | `/api/v1/reports/financial-summary`     | Bearer JWT | Financial summary                         |
| GET    | `/api/v1/reports/daily-summary`         | Bearer JWT | Daily financial summary                   |
| GET    | `/api/v1/expense-categories`            | Bearer JWT | List expense categories                   |
| POST   | `/api/v1/expense-categories`            | Bearer JWT | Create expense category                   |
| GET    | `/api/v1/expense-categories/:id`        | Bearer JWT | Expense category detail                   |
| PATCH  | `/api/v1/expense-categories/:id`        | Bearer JWT | Update expense category                   |
| DELETE | `/api/v1/expense-categories/:id`        | Bearer JWT | Delete an unused expense category         |
| GET    | `/api/v1/expenses`                      | Bearer JWT | List expenses                             |
| POST   | `/api/v1/expenses`                      | Bearer JWT | Create expense                            |
| GET    | `/api/v1/expenses/:id`                  | Bearer JWT | Expense detail                            |
| PATCH  | `/api/v1/expenses/:id`                  | Bearer JWT | Update expense                            |
| DELETE | `/api/v1/expenses/:id`                  | Bearer JWT | Delete expense                            |

List endpoints support `page`, `limit`, `search`, `sortOrder` and module-specific filters.
`sortBy` is restricted to an allowlist per module. Swagger UI documents the available fields.

### Authentication and authorization

1. `POST /api/v1/auth/login` returns an access token (15 minutes by default), a refresh token
   (7 days by default), and the public user object with roles and effective permissions.
2. Send the access token as `Authorization: Bearer <token>`.
3. Exchange the refresh token at `POST /api/v1/auth/refresh`. Refresh tokens rotate on every
   use: the old token is revoked and cannot be used again.
4. Revoke the refresh token at `POST /api/v1/auth/logout`.

Access tokens contain only the user ID. Roles, permissions and store assignments are loaded
from PostgreSQL on every authenticated request, so permission changes take effect immediately.
Only SHA-256 hashes of refresh tokens are stored. Passwords are hashed with Argon2id.

Permission middleware enforces module permissions such as `products.create` or `users.update`.
Phase 2 adds warehouse permissions (`warehouses.*`), stock read permission (`inventory.view`),
stock movement reads (`stock_movements.view`), write capabilities (`inventory.adjust`,
`inventory.transfer`, `inventory.count`), approvals (`inventory.approve`), purchase order
permissions (`purchase_orders.*`) and goods receipt permissions (`goods_receipts.*`). Cashiers
can view warehouses and stock but cannot create or approve inventory operations. Stock keepers
can draft inventory operations but approval requires `inventory.approve`.

Phase 3 adds register permissions (`registers.*`), sales permissions (`sales.view`, `sales.create`,
`sales.complete`, `sales.void`, `sales.view_all`), payment permissions (`payments.*`), discount
permissions (`discounts.*`), refund permissions (`refunds.*`), cash permissions
(`cash_transactions.*`) and receipt permissions (`receipts.view`, `receipts.reprint`). Cashiers
can sell, take payments, apply allowed discounts, draft refunds and record cash movements.
Voiding sales and completing refunds require manager-level permissions. A cashier cannot access
another cashier's held sale unless they have `sales.view_all`.

Phase 4 adds `reports.view`, `reports.profit.view`, and `expenses.view`, `expenses.create`,
`expenses.update`, `expenses.delete`. General reports use `reports.view`; profit, cost of goods,
financial summaries and daily financial summaries require `reports.profit.view`. Expense
management uses the `expenses.*` permissions and stays store-scoped.
Store-level access is enforced for store reads/writes, user management, store settings, the
audit log, every inventory document, every POS document and every report or expense. Register
ownership is also validated. Users with `stores.manage` can access every store; other users are
limited to their assigned stores. SUPER_ADMIN bypasses permission checks.
System roles cannot be deleted, role assignment cannot grant permissions the actor does not
possess, and the last active administrator cannot be deleted, deactivated or demoted.

## Testing

```bash
# Unit and schema tests (no database required)
npm test

# Unit + PostgreSQL integration tests
RUN_DB_TESTS=1 npm test
```

Integration tests create/drop the dedicated `coffee_pos_test` database, apply migrations,
seed it, and exercise authentication, authorization, store access, CRUD, unique constraints,
category cycles, tax/product validation, settings, role permissions, last-admin protection and
audit logging. Phase 2 tests cover warehouse scoping and permissions, stock creation through
approved adjustments, movement history, purchase order totals, partial receiving, over-receipt
prevention, duplicate receipt completion, transfers, stock count application, invalid status
transitions and concurrent stock reductions. Phase 3 tests cover register authorization, tax and
discount calculations, split payments, cash change, insufficient stock, sale idempotency, partial
and full refunds, damaged returns without restocking, duplicate refund prevention, sale voiding,
receipts, cash in/out, held sale access and unauthorized operations. Phase 4 tests cover sales/refund totals, date filters, historical
profit and cost of goods calculations, payment summaries, inventory valuation, stock movement
totals, cashier performance, expense CRUD, daily financial summaries, report permissions and
store-level access. Override the test database with `TEST_DATABASE_URL`.

## Scripts

| Command                 | Description                                 |
| ----------------------- | ------------------------------------------- |
| `npm run dev`           | Start with `tsx watch`                      |
| `npm run build`         | Compile to `dist/`                          |
| `npm start`             | Run the compiled build                      |
| `npm run typecheck`     | Type-check without emitting                 |
| `npm run lint`          | Run ESLint                                  |
| `npm run lint:fix`      | Run ESLint with automatic fixes             |
| `npm run format`        | Format with Prettier                        |
| `npm run format:check`  | Check formatting                            |
| `npm test`              | Run the test suite once                     |
| `npm run test:watch`    | Run tests in watch mode                     |
| `npm run test:coverage` | Run tests with V8 coverage                  |
| `npm run db:generate`   | Generate the Prisma client                  |
| `npm run db:migrate`    | Create/apply a development migration        |
| `npm run db:deploy`     | Apply committed migrations (production)     |
| `npm run db:studio`     | Open Prisma Studio                          |
| `npm run db:seed`       | Seed roles, permissions, admin and defaults |

## Project structure

```text
src/
  config/           env validation, logger, Prisma client, OpenAPI document
  middleware/       authentication, permissions, validation, rate limiting, errors, 404
  modules/
    audit-logs/     administrative audit trail
    auth/           login, refresh, logout, current user, password change
    brands/         product brands
    cash-transactions/ cash in and cash out
    categories/     hierarchical categories
    customers/      customer records
    discounts/      sale and item discounts
    expense-categories/ expense category catalog
    expenses/       store expense records
    goods-receipts/ receiving stock against purchase orders
    health/         liveness and readiness endpoints
    held-sales/     temporarily held carts
    inventory/      stock balances, low-stock queries and stock movement helpers
    payments/       sale payments
    permissions/    permission catalog
    pos/            shared POS helpers and cash reconciliation
    products/       product catalog
    purchase-orders/ supplier purchase orders
    receipts/       sale receipts
    refunds/        refunds and returns
    registers/      POS registers
    reports/        sales, inventory, profit and financial reports
    roles/          roles and role permissions
    sales/          sales, checkout and voiding
    settings/       global and store settings
    stock-adjustments/ manual stock corrections
    stock-counts/   physical stock counts
    stock-movements/ permanent movement history
    stock-transfers/ warehouse-to-warehouse transfers
    stores/         stores and store access
    suppliers/      supplier records
    taxes/          tax configuration
    units/          product units
    users/          users, role and store assignments
    warehouses/     store warehouses
  utils/            app errors, passwords, tokens, validation, access, audit, pagination
  types/            Express and auth type augmentations
  app.ts            Express app assembly
  server.ts         process startup and graceful shutdown
prisma/
  schema.prisma     Phase 1, Phase 2, Phase 3 and Phase 4 data model
  migrations/       committed SQL migrations (including data-preserving upgrades)
  seed.ts           idempotent seed for roles, permissions, admin and defaults
prisma.config.ts    Prisma CLI configuration (datasource, migrations, seed)
tests/              Vitest + Supertest unit and opt-in integration tests
```

Prisma Client is generated into `src/generated/prisma` (gitignored). Run
`npm run db:generate` after cloning, after changing the schema, and before building. Prisma 7
does not generate or seed automatically during `migrate dev`; run each step explicitly.

## Design notes

- **Money**: prices and tax rates use Prisma `Decimal` and PostgreSQL numeric columns. API
  responses serialize decimals as strings. JavaScript floating point is never used for money.
- **Catalog**: products reference a category and unit, with optional brand and tax. Product
  prices are validated as non-negative in Zod and by database check constraints.
- **Categories**: arbitrary nesting is supported. Self-parenting and cycles are rejected in the
  service and by a database check for self-parenting. Categories with children or products
  cannot be deleted.
- **Taxes**: percentage rates cannot exceed 100; all rates must be non-negative. Database check
  constraints enforce the same rules.
- **Settings**: global settings and store overrides use separate tables with unique keys. Values
  are validated against a known setting registry before being stored as JSON. Store settings
  require access to that store.
- **Multi-store**: user-store assignments use an explicit join table. A user's default store
  must be one of their assigned stores.
- **Deletion**: stores, roles, permissions, brands, units, tax records and categories are
  protected when referenced. Deactivate stores and users when history or assignments exist.
- **Inventory balances**: `stocks` stores the current quantity per warehouse and product.
  `stock_movements` is the permanent, append-only history. Movement quantities are signed
  deltas (`beforeQuantity + quantity = afterQuantity`). There are no ordinary CRUD endpoints
  that write stock directly; all changes go through adjustments, receipts, transfers or counts.
- **Concurrency**: stock changes use a conditional `UPDATE ... RETURNING` that checks the new
  balance against zero and the reserved quantity, so two concurrent decreases cannot oversell.
  Document status transitions use conditional updates (`WHERE status = ...`) to prevent duplicate
  approval or completion. A unique index on movement reference, product and type provides a
  second idempotency guard. Operations that are not safe to retry return HTTP 409.
- **Adjustments and counts**: the system quantity is captured when an item is added. Approval
  applies the captured difference to the current balance rather than overwriting the balance with
  the counted value, so sales or other movements recorded while counting are preserved. Negative
  resulting stock is rejected and rolls back the whole transaction.
- **Goods receipts**: creating a receipt is a draft and does not change stock. Completing it
  atomically increments the purchase order received quantities, updates the order status and
  increases stock, with over-receipt prevention. Completed receipts are immutable.
- **Transfers**: a simple two-step flow (approve, then complete) moves stock atomically from the
  source to the destination warehouse at completion. `IN_TRANSIT` is defined for a future
  in-transit workflow but is not used by the current implementation.
- **Purchase order totals**: line totals are calculated on the server as
  `quantity × unitCost − discountAmount + taxAmount`. Order subtotal, discount, tax and total
  are sums of the line values; clients cannot submit arbitrary totals.
- **Low stock**: the effective threshold comes from the `inventory.lowStockThreshold` setting
  (global plus optional store override). The API also accepts an explicit `threshold` query
  parameter. Stock rows track `reservedQuantity` for future reservation flows; no reservation
  endpoints exist yet.
- **POS checkout**: sale prices, discounts and taxes are always recalculated on the server. The
  request only supplies product IDs, quantities and optional discounts. Stock is deducted from
  the selected warehouse or the store's default active warehouse. Sale, items, payments, SALE
  stock movements and held-sale status are written in one transaction with conditional stock
  updates. An optional idempotency key returns the existing sale for a retried checkout.
- **Tax and discounts**: product tax can be percentage or fixed and inclusive or exclusive.
  Line discounts apply to the gross line amount; order discounts are allocated across lines
  proportionally so refunds and line totals remain consistent. Discount codes enforce active
  dates, minimum purchase and maximum discount. Manual discounts require `discounts.apply`.
- **Payments**: split payments are supported. Cash change is calculated only when cash received
  covers it. Bank transfer and QR payments are marked completed only when the request explicitly
  confirms them with a reference number; card numbers and CVV data are never accepted or stored.
- **Refunds**: refunds are drafted, then completed with `refunds.approve` and `payments.refund`.
  Quantities and amounts are validated against the original sale item and protected by
  conditional updates. `restock` controls whether sellable stock is restored; damaged returns do
  not restore stock. Refunds allocate amounts across payments and update sale and payment status.
- **Voiding**: only completed sales can be voided. The sale is preserved with void metadata,
  stock is restored with `SALE_RETURN` movements and payments are marked refunded. External
  provider reversals are not implemented.
- **Held sales**: carts are stored as validated JSON and do not affect stock. Prices, discounts,
  taxes and stock are revalidated when the cart is checked out. Cashiers can only see their own
  held sales unless they have `sales.view_all`.
- **Receipts**: receipts are generated as printer-friendly JSON from the immutable sale record.
  The receipt footer uses `receipt.footer` with store-level override support. Retrieval does not
  modify the sale; reprinting requires `receipts.reprint`.
- **Reporting data**: report endpoints are read-only and use database aggregation and grouping.
  Dates are stored in UTC; `from`/`to` are interpreted as local calendar dates using the
  store's effective `app.timezone` setting. When a report is not scoped to one store, the global
  `app.timezone` setting is used for cross-store date grouping. Sale item rows preserve historical
  product name, SKU, price, cost, tax rate and discount snapshots, and reports use those snapshots
  rather than current product settings.
- **Financial calculations**: gross sales are the sum of completed (including partially/fully
  refunded) sale totals; voided and draft sales are excluded. Refunds are completed refund
  records. Net sales are gross sales minus refunds. Revenue excluding tax is net sales minus net
  tax (sale tax minus the proportional tax on refunded items). COGS uses sale item cost snapshots
  and is reduced only for refunded items marked `restock = true`; damaged returns keep their
  cost as a loss. Gross profit is revenue excluding tax minus COGS. Net profit estimate is gross
  profit minus expenses. Discounts are already embedded in line totals and are not subtracted a
  second time.
- **Inventory valuation**: the inventory report values current quantities at the current product
  cost. It is a current-value report, not a historical profit calculation.
- **Expenses**: expense categories are global; expenses are store-scoped and record category,
  payment method, date, description, optional reference, amount and the recording user. A
  date-only expense is converted to UTC using the store timezone. Expense categories in use
  cannot be deleted.
- **Daily financial summary**: groups sales, payment methods, refunds, expenses and cash in/out
  by local calendar day and store. Cash movements are stored directly against a store and
  optional register. Summary generation never modifies historical transactions.
- **Errors**: thrown `AppError`s and Zod errors are converted centrally. Unexpected errors return
  a generic message; stack traces are never sent to clients.
- **Logging**: Pino redacts authorization headers, cookies, passwords and tokens.
- **Audit**: sensitive administrative actions (users, stores, roles, permissions, settings,
  catalog changes, logins and password changes) are recorded in `audit_logs`.

## Production

```bash
npm ci
npm run db:generate
npm run build
NODE_ENV=production npm start
```

Run `npm run db:generate` before `npm run build`, and `npm run db:deploy` during deployment to
apply migrations. Provide environment variables through your platform's secret manager. Keep
the API behind TLS and a trusted reverse proxy, and set `CORS_ORIGINS` to the exact front-end
origins.
