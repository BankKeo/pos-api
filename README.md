# Coffee POS API

Backend API for a coffee shop point-of-sale system. Built as a modular monolith with
Express, PostgreSQL/Prisma, Zod and TypeScript.

The initial slice contains the application foundation, health/readiness checks, API
documentation, and authentication (Argon2id passwords, short-lived access tokens, rotating
refresh tokens, and role-based authorization middleware). POS domain modules are intentionally
not implemented yet.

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

# 5. Generate the Prisma client, apply migrations and seed the admin user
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

The seeded admin credentials come from `SEED_ADMIN_EMAIL` and `SEED_ADMIN_PASSWORD` in `.env`.
Change them before seeding anything other than a local database.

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
| `SEED_ADMIN_PASSWORD`       |   seed   | —                        | Seed admin password, at least 12 characters            |
| `SEED_ADMIN_NAME`           |    no    | `Store Admin`            | Seed admin display name                                |

Never commit `.env`. `.env.example` documents all supported variables.

## API

All API routes are versioned under `/api/v1`. Response bodies use a `data` envelope and errors use:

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

| Method | Path                   | Auth       | Description                               |
| ------ | ---------------------- | ---------- | ----------------------------------------- |
| GET    | `/health`              | No         | Liveness probe                            |
| GET    | `/ready`               | No         | Readiness probe (PostgreSQL connectivity) |
| POST   | `/api/v1/auth/login`   | No         | Email/password login                      |
| POST   | `/api/v1/auth/refresh` | No         | Rotate refresh token, issue new pair      |
| POST   | `/api/v1/auth/logout`  | No         | Revoke a refresh token                    |
| GET    | `/api/v1/auth/me`      | Bearer JWT | Current user                              |

Login rate limiting applies to login, refresh and logout. The general API limiter applies to
all `/api/v1` routes.

### Authentication flow

1. `POST /api/v1/auth/login` returns an access token (15 minutes by default), a refresh token
   (7 days by default), and the public user object.
2. Send the access token as `Authorization: Bearer <token>`.
3. Exchange the refresh token at `POST /api/v1/auth/refresh`. Refresh tokens rotate on every
   use: the old token is revoked and cannot be used again.
4. Revoke the refresh token at `POST /api/v1/auth/logout`.

Only SHA-256 hashes of refresh tokens are stored in PostgreSQL. Passwords are hashed with
Argon2id.

## Scripts

| Command                 | Description                             |
| ----------------------- | --------------------------------------- |
| `npm run dev`           | Start with `tsx watch`                  |
| `npm run build`         | Compile to `dist/`                      |
| `npm start`             | Run the compiled build                  |
| `npm run typecheck`     | Type-check without emitting             |
| `npm run lint`          | Run ESLint                              |
| `npm run lint:fix`      | Run ESLint with automatic fixes         |
| `npm run format`        | Format with Prettier                    |
| `npm run format:check`  | Check formatting                        |
| `npm test`              | Run the test suite once                 |
| `npm run test:watch`    | Run tests in watch mode                 |
| `npm run test:coverage` | Run tests with V8 coverage              |
| `npm run db:generate`   | Generate the Prisma client              |
| `npm run db:migrate`    | Create/apply a development migration    |
| `npm run db:deploy`     | Apply committed migrations (production) |
| `npm run db:studio`     | Open Prisma Studio                      |
| `npm run db:seed`       | Seed the admin user                     |

## Project structure

```text
src/
  config/           env validation, logger, Prisma client, OpenAPI document
  middleware/       auth, authorization, validation, rate limiting, errors, 404
  modules/
    auth/           login, refresh, logout, current user
    health/         liveness and readiness endpoints
  utils/            app error, password hashing, JWT/token helpers
  types/            Express request augmentation
  app.ts            Express app assembly
  server.ts         process startup and graceful shutdown
prisma/
  schema.prisma     minimal User + RefreshToken schema
  migrations/       committed SQL migrations
  seed.ts           idempotent admin seed
prisma.config.ts    Prisma CLI configuration (datasource, migrations, seed)
tests/              Vitest + Supertest tests
```

Prisma Client is generated into `src/generated/prisma` (gitignored). Run
`npm run db:generate` after cloning, after changing the schema, and before building. Prisma 7
does not generate or seed automatically during `migrate dev`; the quick-start commands above
run each step explicitly.

Feature modules (products, categories, inventory, customers, sales, payments, reports) will be
added when their features are implemented. Keep module boundaries explicit: routes handle HTTP,
controllers translate requests, services own business logic, and Prisma access stays in services.

## Design notes

- **Money**: use `Decimal` in Prisma and decimal arithmetic in application code. Never use
  JavaScript floating point for prices, discounts, taxes or totals.
- **Sales**: complete a sale in a single database transaction, update inventory atomically, and
  use an idempotency key to prevent duplicate processing.
- **Multi-store**: IDs are UUIDs and business logic is not tied to a hard-coded store. Add a
  `storeId` scope when store management is actually implemented.
- **Errors**: thrown `AppError`s and Zod errors are converted centrally. Unexpected errors return
  a generic message; stack traces are never sent to clients, and are logged only on the server.
- **Logging**: Pino redacts authorization headers, cookies, passwords and tokens.
- **Validation**: all request input must pass a Zod schema. Database access is parameterized by
  Prisma, preventing SQL injection.
- **Authorization**: roles are embedded in access tokens; apply the `authorize` middleware to
  routes that require specific roles. Re-check sensitive permissions on the server for
  state-changing operations.

## Dependency notes

- The project uses Prisma ORM 7, the Rust-free client, with the `@prisma/adapter-pg` driver
  adapter. This is why `package.json` sets `"type": "module"` and relative imports include
  `.js` extensions.
- An npm `overrides` entry pins the transitive `effect` package to `3.22.1`, which fixes a
  ReDoS advisory in the version bundled with `@prisma/config` 7.10.1. Re-check and remove the
  override after upgrading Prisma.
- npm 11's `allowScripts` list explicitly approves the install scripts needed by Prisma,
  Argon2, esbuild and fsevents. The `@scarf/scarf` telemetry script is denied.

## Production

```bash
npm ci
npm run db:generate
npm run build
NODE_ENV=production npm start
```

Run `npm run db:generate` before `npm run build`, and `npm run db:deploy` during deployment to
apply migrations. Provide environment variables
through your platform's secret manager. Keep the API behind TLS and a trusted reverse proxy, and
set `CORS_ORIGINS` to the exact front-end origins.
