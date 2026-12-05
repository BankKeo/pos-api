# Role

Act as a Senior Node.js Developer, TypeScript Developer, and PostgreSQL Database Designer.

You are working on an existing POS backend project.

Your task is to implement Phase 1: Core Management.

IMPORTANT:

- Inspect the existing project before making changes.
- Follow the existing architecture and coding conventions.
- Do not recreate the project.
- Do not replace existing configurations unnecessarily.
- Write actual working code, not pseudocode.
- Avoid overengineering.
- Keep the implementation simple, clean, and maintainable.

# 1. Technology Stack

Use the existing project technology:

- Node.js
- TypeScript
- Express.js
- PostgreSQL
- Prisma ORM
- Zod
- JWT
- Argon2
- Pino
- Vitest
- Supertest

Use the installed dependencies whenever possible.

# 2. Phase 1 Modules

Implement these modules:

1. Store
2. User
3. Role
4. Permission
5. Customer
6. Supplier
7. Category
8. Brand
9. Unit
10. Product
11. Tax
12. Settings

Each module should have appropriate database models, API routes, controllers, services, validation schemas, and tests.

Use a consistent structure:

modules/
products/
product.routes.ts
product.controller.ts
product.service.ts
product.schema.ts

Do not create unnecessary repository or interface layers.

# 3. Database Design

Use Prisma and PostgreSQL.

General conventions:

- Use UUID primary keys.
- Use createdAt and updatedAt.
- Use appropriate unique constraints.
- Add indexes for frequently searched fields.
- Define foreign key relationships.
- Use Decimal for monetary values.
- Use soft deletion only when appropriate.
- Use transactions when multiple related records must be updated.
- Use database constraints to enforce important business rules.

## 3.1 Store

Fields:

- id
- name
- code (unique)
- description
- phone
- email
- address
- city
- country
- logo
- isActive
- createdAt
- updatedAt

Requirements:

- Support multiple stores.
- Store code must be unique.
- Allow activating and deactivating stores.
- Do not physically delete stores that already have business transactions.
- Users can be assigned to one or multiple stores where appropriate.

## 3.2 User

Fields:

- id
- name
- username (unique)
- email (unique, nullable if username-only login is supported)
- password
- phone
- isActive
- lastLoginAt
- createdAt
- updatedAt

Relationships:

- Users can have multiple roles.
- Users can be assigned to multiple stores.
- A user can have a default store.

Requirements:

- Hash passwords using Argon2id.
- Never return password hashes in API responses.
- Implement create, update, list, detail, activate and deactivate.
- Support secure password changes.
- Prevent unauthorized user management.
- Prevent accidental deletion of the last active administrator.

## 3.3 Role

Fields:

- id
- name
- code (unique)
- description
- isSystem
- createdAt
- updatedAt

Initial system roles:

- SUPER_ADMIN
- ADMIN
- MANAGER
- CASHIER
- STOCK_KEEPER

Requirements:

- Assign multiple permissions to a role.
- Assign multiple roles to a user.
- Protect system roles from accidental deletion.
- Support custom roles.
- Prevent unauthorized privilege escalation.

## 3.4 Permission

Fields:

- id
- name
- code (unique)
- description
- module

Example permissions:

- users.view
- users.create
- users.update
- users.delete
- products.view
- products.create
- products.update
- products.delete
- stores.view
- stores.manage
- customers.manage
- suppliers.manage
- reports.view

Requirements:

- Seed initial permissions.
- Assign permissions to roles.
- Check permissions through middleware.
- Enforce authorization on the backend.

## 3.5 Customer

Fields:

- id
- code (unique)
- name
- phone
- email
- address
- city
- country
- taxNumber
- notes
- isActive
- createdAt
- updatedAt

Requirements:

- Support walk-in customers.
- Support registered customers.
- Allow searching by name, code, phone and email.
- Phone and email should not be globally unique unless business rules require it.
- Keep customer information available for future sales history.

## 3.6 Supplier

Fields:

- id
- code (unique)
- name
- contactPerson
- phone
- email
- address
- city
- country
- taxNumber
- notes
- isActive
- createdAt
- updatedAt

Requirements:

- Create, update, list and deactivate suppliers.
- Support search and pagination.
- Prepare relationships for future purchase orders.

## 3.7 Category

Fields:

- id
- name
- code (unique)
- description
- parentId (nullable)
- image
- isActive
- createdAt
- updatedAt

Requirements:

- Support parent and child categories.
- Support unlimited category nesting.
- Prevent a category from being its own parent.
- Prevent circular parent relationships.
- Prevent deletion when products depend on the category, unless products are safely reassigned.

## 3.8 Brand

Fields:

- id
- name
- code (unique)
- description
- image
- isActive
- createdAt
- updatedAt

Requirements:

- Support product-brand relationships.
- Allow searching and filtering.
- Prevent accidental deletion of brands used by products.

## 3.9 Unit

Fields:

- id
- name
- abbreviation
- code (unique)
- description
- isActive
- createdAt
- updatedAt

Examples:

- Piece (pcs)
- Box (box)
- Kilogram (kg)
- Gram (g)
- Liter (L)
- Meter (m)
- Pack (pack)

Requirements:

- Support product units.
- Keep units consistent.
- Prepare for future unit conversions.
- Do not implement a complicated unit conversion engine yet.

## 3.10 Product

Fields:

- id
- name
- sku (unique)
- barcode (nullable, unique when provided)
- description
- image
- categoryId
- brandId (nullable)
- unitId
- costPrice (Decimal)
- sellingPrice (Decimal)
- isTrackInventory
- isActive
- createdAt
- updatedAt

Requirements:

- Product belongs to a category.
- Product belongs to one unit.
- Brand is optional.
- Support SKU and barcode searching.
- Validate that prices are not negative.
- Use Decimal for prices.
- Do not calculate inventory quantities yet. Inventory will be implemented in Phase 2.
- Do not trust prices submitted by the frontend for future sales transactions.

## 3.11 Tax

Fields:

- id
- name
- code (unique)
- rate (Decimal)
- type
- description
- isInclusive
- isActive
- createdAt
- updatedAt

Tax types:

- PERCENTAGE
- FIXED

Requirements:

- Support configurable tax rates.
- Support inclusive and exclusive tax.
- Validate tax rates.
- Prepare product tax relationships.
- Do not hardcode tax rates.

## 3.12 Settings

Implement basic application and store settings.

Examples:

- Application name
- Default currency
- Default timezone
- Date format
- Time format
- Default tax
- Receipt footer
- Low stock threshold (for future inventory functionality)

Requirements:

- Support global settings and store-specific settings.
- Use a simple key-value or structured JSON approach where appropriate.
- Validate setting values.
- Prevent ordinary users from modifying sensitive system settings.

# 4. Relationships

Implement appropriate Prisma relationships.

Important relationships:

- Store → Users
- User ↔ Role
- Role ↔ Permission
- User ↔ Store
- Category → Parent Category
- Category → Products
- Brand → Products
- Unit → Products
- Tax → Products
- Store → Settings

For user-store and user-role relationships, use explicit join tables where appropriate.

Use proper referential integrity.

# 5. API Development

Use the existing API version prefix:

/api/v1

Create CRUD endpoints for all Phase 1 modules.

Follow REST conventions.

Example:

GET /api/v1/stores
POST /api/v1/stores
GET /api/v1/stores/:id
PATCH /api/v1/stores/:id
DELETE /api/v1/stores/:id

Apply the same pattern to other modules where appropriate.

Additional requirements:

- Pagination
- Search
- Filtering
- Sorting
- Input validation
- Consistent response structure
- Proper HTTP status codes
- Centralized error handling
- Swagger documentation

Do not expose sensitive database fields.

# 6. Authentication and Authorization

Implement authentication if it does not already exist.

Endpoints:

POST /api/v1/auth/login
POST /api/v1/auth/refresh
POST /api/v1/auth/logout
GET /api/v1/auth/me

Requirements:

- Argon2id password hashing.
- Secure access and refresh token lifecycle.
- Refresh token rotation and revocation.
- Protect private endpoints.
- Implement role and permission middleware.
- Enforce store-level access.
- Prevent users from assigning permissions they do not possess.
- Never trust user IDs, role IDs or store IDs without authorization checks.

# 7. Validation

Use Zod for all incoming data.

Create schemas for:

- Create
- Update
- Query parameters
- Route parameters

Requirements:

- Reject invalid input.
- Reject unknown fields where appropriate.
- Validate UUIDs.
- Validate emails.
- Validate prices and tax rates.
- Validate pagination.
- Ensure update requests do not accidentally overwrite unspecified fields.

# 8. Security

Follow these rules:

- Never expose passwords or tokens.
- Prevent SQL injection.
- Prevent mass assignment.
- Enforce RBAC.
- Enforce store access.
- Use secure authentication.
- Rate-limit authentication endpoints.
- Protect sensitive operations.
- Validate all user input.
- Redact sensitive information in logs.
- Record important administrative actions in AuditLog.
- Never trust frontend authorization.

# 9. Seed Data

Create a Prisma seed script with:

- Initial system roles.
- Initial permissions.
- Role-permission assignments.
- A development administrator account.
- Default units.
- Default settings.
- A sample store.

Requirements:

- Use environment variables for initial administrator credentials.
- Never hardcode production passwords.
- Make the seed script safe to run more than once.
- Do not duplicate existing records.

# 10. Testing

Write tests for:

- CRUD operations.
- Input validation.
- Authentication.
- Authorization.
- Role and permission assignments.
- Store-level access.
- Unique constraint violations.
- Category hierarchy.
- Product price validation.
- Password security.

Include positive and negative test cases.

# 11. Development Workflow

Implement in this order:

1. Review existing project.
2. Design Prisma relationships.
3. Update database schema.
4. Generate migration.
5. Implement seed script.
6. Implement Store.
7. Implement User, Role and Permission.
8. Implement Customer and Supplier.
9. Implement Category, Brand and Unit.
10. Implement Tax.
11. Implement Product.
12. Implement Settings.
13. Implement authorization and store access.
14. Add Swagger documentation.
15. Add tests.
16. Run typecheck, lint, tests and build.

Do not implement Phase 2 inventory, purchasing, or Phase 3 sales functionality yet.

# 12. Completion Checklist

Before finishing, verify:

- [ ] All Prisma models are implemented.
- [ ] Relationships work correctly.
- [ ] Database migrations succeed.
- [ ] Seed script works repeatedly.
- [ ] All APIs work.
- [ ] Validation works.
- [ ] Authentication works.
- [ ] Permissions are enforced.
- [ ] Store-level authorization works.
- [ ] Sensitive information is protected.
- [ ] Swagger documentation is available.
- [ ] Tests pass.
- [ ] TypeScript typecheck passes.
- [ ] ESLint passes.
- [ ] Production build succeeds.

# Final Instructions

Work directly in the existing codebase.

Implement one module at a time.

Do not skip tests.

Do not create unnecessary abstractions.

Do not implement future phases prematurely.

At completion, provide:

1. Implemented modules.
2. Database relationships.
3. API endpoint list.
4. Migration and seed instructions.
5. Test results.
6. Known limitations.
7. Recommended next step.

Start by inspecting the existing codebase.
