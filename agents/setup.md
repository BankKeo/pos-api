Act as a Senior Node.js and TypeScript Developer.

Initialize a clean, maintainable POS backend project from scratch.

## Technology Stack

- Node.js LTS
- TypeScript
- Express.js
- PostgreSQL
- Prisma ORM
- Zod
- JWT authentication
- Argon2 password hashing
- Pino logging
- Vitest and Supertest
- Swagger API documentation
- npm

## Architecture

Use a simple Modular Monolith architecture.

Follow:

- Clean and readable code.
- Separation of concerns.
- SOLID principles where useful.
- Feature-based modules.
- Simple service and controller structure.
- Centralized error handling.
- Reusable middleware.

Avoid:

- Overengineering.
- Unnecessary interfaces and abstractions.
- Complex dependency injection frameworks.
- Microservices.
- Excessive folder nesting.
- Unnecessary npm packages.

## Folder Structure

Use this structure:

src/
config/
modules/
auth/
users/
products/
categories/
inventory/
customers/
sales/
payments/
reports/
middleware/
utils/
app.ts
server.ts

prisma/
schema.prisma
seed.ts

tests/

Create module folders only when needed. Do not create empty files for future features.

## Initial Setup Tasks

1. Inspect the current workspace.
2. Initialize npm and TypeScript.
3. Install necessary dependencies.
4. Configure strict TypeScript.
5. Configure Express.
6. Configure environment variables with Zod.
7. Configure PostgreSQL and Prisma.
8. Configure centralized error handling.
9. Configure Pino logging.
10. Configure Helmet, CORS and rate limiting.
11. Configure request validation using Zod.
12. Configure Swagger.
13. Create health and readiness endpoints.
14. Configure ESLint and Prettier.
15. Configure Vitest and Supertest.
16. Configure Docker Compose for local PostgreSQL.
17. Create .env.example and .gitignore.
18. Write a simple README.

## Security Requirements

- Hash passwords using Argon2id.
- Never store plaintext passwords.
- Use secure authentication and refresh token handling.
- Validate all incoming requests.
- Use Helmet.
- Configure strict CORS.
- Apply rate limiting to authentication endpoints.
- Never expose secrets.
- Never commit .env.
- Prevent SQL injection.
- Enforce authorization on the backend.
- Do not trust prices, discounts or totals from the frontend.
- Redact sensitive information from logs.
- Do not expose stack traces in production.

## POS Requirements

Prepare the architecture to support:

- Products and barcodes.
- Categories.
- Inventory.
- Customers.
- Sales and sale items.
- Payments.
- Refunds.
- Discounts.
- Taxes.
- Cash registers.
- Cashier shifts.
- Users and permissions.
- Sales reports.

Important:

- Use database transactions when completing sales.
- Use decimal arithmetic for money.
- Prevent duplicate sale processing.
- Ensure inventory updates are consistent.
- Design with future multi-store support in mind, without implementing unnecessary complexity now.

## TypeScript

Enable strict mode and proper type checking.

Avoid using any.

## NPM Scripts

Provide:

- dev
- build
- start
- typecheck
- lint
- format
- test
- test:coverage
- db:generate
- db:migrate
- db:studio
- db:seed

## Implementation Rules

- Actually create the files and install dependencies.
- Use compatible, maintained package versions.
- Do not just provide instructions.
- Do not implement future POS features yet.
- Keep the initial database schema minimal.
- Do not add unnecessary abstractions.
- Ensure all scripts work.
- Run typecheck, lint, tests and production build.
- Fix any errors.

## Final Result

Provide:

1. Final folder structure.
2. Installed dependencies.
3. Setup instructions.
4. Environment configuration.
5. Commands to run the project.
6. Test and build results.

Start by inspecting the current workspace and initialize the project.
