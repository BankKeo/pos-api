# Coffee POS API

Backend API for a coffee shop point-of-sale system. Built as a modular monolith with
Express, PostgreSQL/Prisma, Zod and TypeScript.

Phase 1 (core management) is implemented: stores, users, roles, permissions, customers,
suppliers, categories, brands, units, products, taxes, settings and an administrative audit
log. Authentication uses Argon2id passwords, short-lived access tokens and rotating refresh
tokens. Authorization is permission-based and store access is enforced on the server.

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
docker compose up -d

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

| Method | Path                                | Auth       | Description                               |
| ------ | ----------------------------------- | ---------- | ----------------------------------------- |
| GET    | `/health`                           | No         | Liveness probe                            |
| GET    | `/ready`                            | No         | Readiness probe (PostgreSQL connectivity) |
| POST   | `/api/v1/auth/login`                | No         | Email/password login                      |
| POST   | `/api/v1/auth/refresh`              | No         | Rotate refresh token, issue new pair      |
| POST   | `/api/v1/auth/logout`               | No         | Revoke a refresh token                    |
| GET    | `/api/v1/auth/me`                   | Bearer JWT | Current user with roles and permissions   |
| POST   | `/api/v1/auth/change-password`      | Bearer JWT | Change own password                       |
| GET    | `/api/v1/stores`                    | Bearer JWT | List stores                               |
| POST   | `/api/v1/stores`                    | Bearer JWT | Create store                              |
| GET    | `/api/v1/stores/:id`                | Bearer JWT | Store detail                              |
| PATCH  | `/api/v1/stores/:id`                | Bearer JWT | Update store                              |
| DELETE | `/api/v1/stores/:id`                | Bearer JWT | Delete an unused store                    |
| POST   | `/api/v1/stores/:id/activate`       | Bearer JWT | Activate store                            |
| POST   | `/api/v1/stores/:id/deactivate`     | Bearer JWT | Deactivate store                          |
| GET    | `/api/v1/users`                     | Bearer JWT | List users                                |
| POST   | `/api/v1/users`                     | Bearer JWT | Create user                               |
| GET    | `/api/v1/users/:id`                 | Bearer JWT | User detail                               |
| PATCH  | `/api/v1/users/:id`                 | Bearer JWT | Update user, roles and stores             |
| DELETE | `/api/v1/users/:id`                 | Bearer JWT | Delete user                               |
| POST   | `/api/v1/users/:id/activate`        | Bearer JWT | Activate user                             |
| POST   | `/api/v1/users/:id/deactivate`      | Bearer JWT | Deactivate user                           |
| PATCH  | `/api/v1/users/:id/password`        | Bearer JWT | Reset a user password                     |
| GET    | `/api/v1/roles`                     | Bearer JWT | List roles                                |
| POST   | `/api/v1/roles`                     | Bearer JWT | Create custom role                        |
| GET    | `/api/v1/roles/:id`                 | Bearer JWT | Role detail                               |
| PATCH  | `/api/v1/roles/:id`                 | Bearer JWT | Update role                               |
| DELETE | `/api/v1/roles/:id`                 | Bearer JWT | Delete custom role                        |
| PUT    | `/api/v1/roles/:id/permissions`     | Bearer JWT | Replace role permissions                  |
| GET    | `/api/v1/permissions`               | Bearer JWT | List permissions                          |
| POST   | `/api/v1/permissions`               | Bearer JWT | Create permission                         |
| GET    | `/api/v1/permissions/:id`           | Bearer JWT | Permission detail                         |
| PATCH  | `/api/v1/permissions/:id`           | Bearer JWT | Update permission                         |
| DELETE | `/api/v1/permissions/:id`           | Bearer JWT | Delete unused permission                  |
| GET    | `/api/v1/customers`                 | Bearer JWT | List customers                            |
| POST   | `/api/v1/customers`                 | Bearer JWT | Create customer                           |
| GET    | `/api/v1/customers/:id`             | Bearer JWT | Customer detail                           |
| PATCH  | `/api/v1/customers/:id`             | Bearer JWT | Update customer                           |
| DELETE | `/api/v1/customers/:id`             | Bearer JWT | Delete customer                           |
| POST   | `/api/v1/customers/:id/activate`    | Bearer JWT | Activate customer                         |
| POST   | `/api/v1/customers/:id/deactivate`  | Bearer JWT | Deactivate customer                       |
| GET    | `/api/v1/suppliers`                 | Bearer JWT | List suppliers                            |
| POST   | `/api/v1/suppliers`                 | Bearer JWT | Create supplier                           |
| GET    | `/api/v1/suppliers/:id`             | Bearer JWT | Supplier detail                           |
| PATCH  | `/api/v1/suppliers/:id`             | Bearer JWT | Update supplier                           |
| DELETE | `/api/v1/suppliers/:id`             | Bearer JWT | Delete supplier                           |
| POST   | `/api/v1/suppliers/:id/activate`    | Bearer JWT | Activate supplier                         |
| POST   | `/api/v1/suppliers/:id/deactivate`  | Bearer JWT | Deactivate supplier                       |
| GET    | `/api/v1/categories`                | Bearer JWT | List categories                           |
| POST   | `/api/v1/categories`                | Bearer JWT | Create category                           |
| GET    | `/api/v1/categories/:id`            | Bearer JWT | Category detail with children             |
| PATCH  | `/api/v1/categories/:id`            | Bearer JWT | Update category parent                    |
| DELETE | `/api/v1/categories/:id`            | Bearer JWT | Delete an unused category                 |
| POST   | `/api/v1/categories/:id/activate`   | Bearer JWT | Activate category                         |
| POST   | `/api/v1/categories/:id/deactivate` | Bearer JWT | Deactivate category                       |
| GET    | `/api/v1/brands`                    | Bearer JWT | List brands                               |
| POST   | `/api/v1/brands`                    | Bearer JWT | Create brand                              |
| GET    | `/api/v1/brands/:id`                | Bearer JWT | Brand detail                              |
| PATCH  | `/api/v1/brands/:id`                | Bearer JWT | Update brand                              |
| DELETE | `/api/v1/brands/:id`                | Bearer JWT | Delete an unused brand                    |
| POST   | `/api/v1/brands/:id/activate`       | Bearer JWT | Activate brand                            |
| POST   | `/api/v1/brands/:id/deactivate`     | Bearer JWT | Deactivate brand                          |
| GET    | `/api/v1/units`                     | Bearer JWT | List units                                |
| POST   | `/api/v1/units`                     | Bearer JWT | Create unit                               |
| GET    | `/api/v1/units/:id`                 | Bearer JWT | Unit detail                               |
| PATCH  | `/api/v1/units/:id`                 | Bearer JWT | Update unit                               |
| DELETE | `/api/v1/units/:id`                 | Bearer JWT | Delete an unused unit                     |
| POST   | `/api/v1/units/:id/activate`        | Bearer JWT | Activate unit                             |
| POST   | `/api/v1/units/:id/deactivate`      | Bearer JWT | Deactivate unit                           |
| GET    | `/api/v1/products`                  | Bearer JWT | List products                             |
| POST   | `/api/v1/products`                  | Bearer JWT | Create product                            |
| GET    | `/api/v1/products/:id`              | Bearer JWT | Product detail                            |
| PATCH  | `/api/v1/products/:id`              | Bearer JWT | Update product                            |
| DELETE | `/api/v1/products/:id`              | Bearer JWT | Delete product                            |
| POST   | `/api/v1/products/:id/activate`     | Bearer JWT | Activate product                          |
| POST   | `/api/v1/products/:id/deactivate`   | Bearer JWT | Deactivate product                        |
| GET    | `/api/v1/taxes`                     | Bearer JWT | List taxes                                |
| POST   | `/api/v1/taxes`                     | Bearer JWT | Create tax                                |
| GET    | `/api/v1/taxes/:id`                 | Bearer JWT | Tax detail                                |
| PATCH  | `/api/v1/taxes/:id`                 | Bearer JWT | Update tax                                |
| DELETE | `/api/v1/taxes/:id`                 | Bearer JWT | Delete an unused tax                      |
| POST   | `/api/v1/taxes/:id/activate`        | Bearer JWT | Activate tax                              |
| POST   | `/api/v1/taxes/:id/deactivate`      | Bearer JWT | Deactivate tax                            |
| GET    | `/api/v1/settings`                  | Bearer JWT | Global settings                           |
| PUT    | `/api/v1/settings`                  | Bearer JWT | Update global settings                    |
| GET    | `/api/v1/settings/stores/:storeId`  | Bearer JWT | Global + store settings                   |
| PUT    | `/api/v1/settings/stores/:storeId`  | Bearer JWT | Update store settings                     |
| GET    | `/api/v1/audit-logs`                | Bearer JWT | Administrative audit log                  |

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
Store-level access is enforced for store reads/writes, user management, store settings and the
audit log. Users with `stores.manage` can access every store; other users are limited to their
assigned stores. SUPER_ADMIN bypasses permission checks. System roles cannot be deleted, role
assignment cannot grant permissions the actor does not possess, and the last active
administrator cannot be deleted, deactivated or demoted.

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
audit logging. Override the test database with `TEST_DATABASE_URL`.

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
    categories/     hierarchical categories
    customers/      customer records
    health/         liveness and readiness endpoints
    permissions/    permission catalog
    products/       product catalog
    roles/          roles and role permissions
    settings/       global and store settings
    stores/         stores and store access
    suppliers/      supplier records
    taxes/          tax configuration
    units/          product units
    users/          users, role and store assignments
  utils/            app errors, passwords, tokens, validation, access, audit, pagination
  types/            Express and auth type augmentations
  app.ts            Express app assembly
  server.ts         process startup and graceful shutdown
prisma/
  schema.prisma     Phase 1 data model
  migrations/       committed SQL migrations (including data-preserving upgrade)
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
