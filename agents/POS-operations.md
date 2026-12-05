# Role

Act as a Senior Node.js Developer, TypeScript Developer, POS System Architect, and Payment Processing Engineer.

You are working on an existing POS backend project that has completed:

- Phase 1: Core Management
- Phase 2: Inventory Management

Your task is to implement Phase 3: POS Operations.

The objective is to build a reliable POS transaction system that supports cashier operations, sales, payments, refunds, receipts, and cash management.

IMPORTANT:

- Inspect the existing project before making changes.
- Reuse existing modules and database models.
- Do not recreate existing functionality.
- Follow existing architecture and coding conventions.
- Write actual working code.
- Avoid overengineering.
- Do not introduce unnecessary dependencies.
- Do not refactor unrelated modules.

# 1. Technology Stack

Use the existing stack:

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

# 2. Modules to Implement

Implement these modules:

1. Register
2. Cashier Shift
3. Sale
4. Sale Items
5. Payment
6. Discount
7. Refund and Return
8. Receipt
9. Cash In / Cash Out
10. Hold Sale
11. Void Sale

Keep related functionality together where appropriate. Do not create unnecessary folders for every database table.

# 3. Register Module

Manage POS terminals and cash registers.

Fields:

- id
- storeId
- name
- code
- description
- isActive
- createdAt
- updatedAt

Requirements:

- A store can have multiple registers.
- Register code must be unique within its store.
- Support activate and deactivate.
- Assign registers to stores.
- Only authorized users can manage registers.
- Prevent deletion if historical transactions exist.

API:

- GET /api/v1/registers
- POST /api/v1/registers
- GET /api/v1/registers/:id
- PATCH /api/v1/registers/:id
- DELETE /api/v1/registers/:id

# 4. Cashier Shift Module

Manage cashier working sessions.

Fields:

- id
- shiftNumber
- storeId
- registerId
- cashierId
- openedAt
- closedAt
- openingCash
- expectedCash
- actualCash
- cashDifference
- status
- note
- createdAt
- updatedAt

Statuses:

- OPEN
- CLOSED

Requirements:

- Cashier opens a shift with opening cash.
- A register can have only one open shift at a time.
- Prevent unauthorized users from opening shifts.
- Cashier can only operate within an authorized store.
- Track all cash transactions during a shift.
- Calculate expected cash on the server.
- Cashier submits actual cash during closing.
- Calculate cash difference automatically.
- Preserve shift history.
- Prevent editing closed shifts.
- Record who opened and closed each shift.

API:

- POST /api/v1/shifts/open
- GET /api/v1/shifts
- GET /api/v1/shifts/:id
- GET /api/v1/shifts/current
- POST /api/v1/shifts/:id/close

# 5. Sale Module

Create the main POS sales functionality.

Fields:

- id
- saleNumber
- storeId
- registerId
- shiftId
- cashierId
- customerId
- subtotal
- discountAmount
- taxAmount
- totalAmount
- paidAmount
- changeAmount
- status
- note
- soldAt
- createdAt
- updatedAt

Statuses:

- DRAFT
- COMPLETED
- VOIDED
- PARTIALLY_REFUNDED
- REFUNDED

Requirements:

- Create a sale.
- Add multiple products.
- Search products by SKU or barcode.
- Support walk-in customers.
- Support registered customers.
- Calculate all totals on the backend.
- Validate product availability.
- Validate active store and register.
- Require an open cashier shift.
- Apply taxes and discounts correctly.
- Use Decimal for all monetary calculations.
- Never trust prices or totals sent by the frontend.
- Save historical product names, SKU, prices, tax and discount information in sale items.
- Generate unique sale numbers.
- Prevent duplicate sale processing using idempotency keys.

Sale items:

- id
- saleId
- productId
- productName
- sku
- barcode
- quantity
- unitPrice
- costPrice
- discountAmount
- taxRate
- taxAmount
- lineSubtotal
- lineTotal

Requirements:

- Preserve historical product information.
- Calculate line totals on the server.
- Validate quantities.
- Support line-level discounts.
- Use the applicable product tax configuration.
- Preserve the cost price at the time of sale for future profit reports.

# 6. Sale Checkout and Inventory Integration

This is a critical section.

When completing a sale:

1. Validate the cashier and open shift.
2. Validate the store and register.
3. Validate all products.
4. Validate stock availability in the selling warehouse.
5. Calculate prices, discounts, and taxes on the server.
6. Validate payment amounts.
7. Create the sale.
8. Create sale items.
9. Deduct inventory.
10. Create SALE stock movement records.
11. Create payment records.
12. Update shift cash totals where applicable.
13. Mark the sale COMPLETED.

All operations must be atomic within a database transaction.

If any operation fails, roll back the entire transaction.

Prevent:

- Duplicate checkout.
- Negative stock.
- Double inventory deduction.
- Double payment recording.
- Concurrent overselling.

Use appropriate database locking or conditional stock updates.

Do not call external payment services inside a long-running database transaction. For external payments, use a safe payment lifecycle with provider confirmation and idempotent processing.

# 7. Payment Module

Support multiple payment methods.

Initial payment methods:

- CASH
- CARD
- BANK_TRANSFER
- QR_PAYMENT
- OTHER

Fields:

- id
- paymentNumber
- saleId
- method
- amount
- referenceNumber
- status
- paidAt
- createdAt

Statuses:

- PENDING
- COMPLETED
- FAILED
- REFUNDED
- PARTIALLY_REFUNDED

Requirements:

- Support multiple payment methods in one sale.
- Support split payments.
- Validate payment totals.
- Calculate cash change on the server.
- Track payment references.
- Prevent duplicate payments.
- Maintain payment history.
- Do not store card numbers, CVV, or sensitive card data.
- Support future integration with external payment providers.

For QR and bank transfer payments, do not automatically mark payment as completed unless payment confirmation has been verified.

# 8. Discount Module

Implement discounts for sales and products.

Fields:

- id
- name
- code
- type
- value
- startDate
- endDate
- minPurchaseAmount
- maxDiscountAmount
- isActive
- createdAt
- updatedAt

Types:

- PERCENTAGE
- FIXED

Requirements:

- Support order-level discounts.
- Support item-level discounts.
- Validate discount availability.
- Enforce minimum purchase.
- Enforce maximum discount.
- Calculate discounts on the backend.
- Require appropriate permission for manual discounts.
- Preserve discount information in completed sale records.

Do not allow discounts to create negative prices or totals.

# 9. Refund and Return Module

Allow authorized users to refund completed sales.

Fields:

- id
- refundNumber
- saleId
- storeId
- cashierId
- reason
- refundAmount
- status
- refundedAt
- createdAt

Refund items:

- id
- refundId
- saleItemId
- productId
- quantity
- unitPrice
- refundAmount

Statuses:

- DRAFT
- COMPLETED
- CANCELLED

Requirements:

- Refund only completed sale items.
- Validate refundable quantities.
- Prevent refunding more than originally sold.
- Support partial refunds.
- Support full refunds.
- Support refund reasons.
- Calculate refund amounts on the server.
- Record refund payment method.
- Restore inventory only when the returned product is approved as sellable.
- Support damaged or unsellable returns without restoring sellable stock.
- Create appropriate stock movement records when stock is restored.
- Update sale and payment refund statuses.
- Record the responsible user.
- Require authorization for refunds.
- Prevent duplicate refunds.

Use database transactions for refund processing.

# 10. Receipt Module

Create receipt generation.

Receipt should contain:

- Store name
- Store address
- Store contact information
- Receipt number
- Sale number
- Date and time
- Cashier
- Register
- Customer
- Product name
- Quantity
- Unit price
- Discounts
- Tax
- Subtotal
- Total
- Payment methods
- Amount paid
- Change
- Receipt footer

Requirements:

- Support receipt retrieval by sale ID.
- Support receipt reprinting.
- Support configurable receipt footer.
- Support store-specific receipt settings.
- Preserve original transaction details.
- Do not modify completed sales when reprinting.
- Use a printer-friendly receipt format.
- Do not introduce complicated PDF infrastructure unless necessary.

API:

- GET /api/v1/receipts/:saleId

# 11. Cash In / Cash Out Module

Allow cashiers to record cash movements.

Fields:

- id
- transactionNumber
- shiftId
- type
- amount
- reason
- note
- createdBy
- createdAt

Types:

- CASH_IN
- CASH_OUT

Requirements:

- Require an open cashier shift.
- Validate positive amounts.
- Require a reason.
- Record responsible user.
- Update expected cash.
- Never allow unauthorized cash adjustments.
- Preserve transaction history.
- Do not modify historical cash movements.

API:

- POST /api/v1/cash-transactions
- GET /api/v1/cash-transactions
- GET /api/v1/cash-transactions/:id

# 12. Hold Sale Module

Allow cashiers to temporarily save unfinished sales.

Fields:

- id
- storeId
- registerId
- shiftId
- cashierId
- customerId
- items
- note
- status
- createdAt
- updatedAt

Statuses:

- ON_HOLD
- RESUMED
- CANCELLED

Requirements:

- Save unfinished cart information.
- Allow cashier to resume a held sale.
- Allow editing before checkout.
- Preserve customer selection.
- Support multiple held sales.
- Do not deduct inventory when a sale is put on hold.
- Revalidate prices, discounts, taxes, and stock when checkout occurs.
- Prevent unauthorized access to another cashier's held sales unless permission allows it.

# 13. Void Sale Module

Allow authorized cancellation of sales.

Requirements:

- Only allow voiding completed sales under defined business rules.
- Require a reason.
- Require permission.
- Restore stock when appropriate.
- Reverse or refund payments according to payment method and provider capabilities.
- Create reversal stock movement records.
- Preserve original sale records.
- Never delete completed sales.
- Prevent duplicate void processing.
- Record the responsible user.
- Perform internal changes atomically.

For external payment reversals, use a separate payment reversal workflow and record the provider result.

# 14. API Conventions

Use:

/api/v1

Implement REST endpoints for all modules.

Follow existing project conventions for:

- Pagination.
- Search.
- Filtering.
- Sorting.
- Validation.
- Error handling.
- Authentication.
- Authorization.
- Response format.
- Swagger documentation.

Do not expose internal database errors or stack traces.

# 15. Permissions

Add permissions to the existing RBAC system.

Examples:

Registers:

- registers.view
- registers.create
- registers.update
- registers.delete

Shifts:

- shifts.view
- shifts.open
- shifts.close
- shifts.manage

Sales:

- sales.view
- sales.create
- sales.complete
- sales.void

Payments:

- payments.view
- payments.process
- payments.refund

Discounts:

- discounts.view
- discounts.create
- discounts.apply
- discounts.approve

Refunds:

- refunds.view
- refunds.create
- refunds.approve

Cash:

- cash_transactions.view
- cash_transactions.create

Receipts:

- receipts.view
- receipts.reprint

Enforce permissions on the backend.

Do not give cashiers administrator permissions.

# 16. Security and Financial Integrity

Mandatory rules:

- Never trust frontend prices or totals.
- Use Decimal for money.
- Never use JavaScript floating-point arithmetic for financial calculations.
- Use database transactions for internal checkout operations.
- Prevent duplicate payment processing.
- Prevent duplicate refunds.
- Use idempotency keys.
- Record audit logs for sensitive operations.
- Do not store sensitive card information.
- Verify external payment confirmations.
- Protect against concurrent inventory updates.
- Preserve historical financial records.
- Enforce store and register access.
- Do not expose sensitive customer information unnecessarily.

# 17. Testing

Create tests for:

- Opening and closing shifts.
- Duplicate open shifts.
- Register authorization.
- Creating sales.
- Multiple sale items.
- Tax calculations.
- Discount calculations.
- Split payments.
- Cash change calculations.
- Insufficient stock.
- Concurrent checkout.
- Duplicate checkout requests.
- Partial refunds.
- Full refunds.
- Duplicate refund prevention.
- Cash in and cash out.
- Held sales.
- Sale voiding.
- Receipt retrieval.
- Unauthorized operations.

Use an isolated test database.

# 18. Implementation Order

Implement in this sequence:

1. Inspect existing Phase 1 and Phase 2 models.
2. Design POS database relationships.
3. Implement Register.
4. Implement Cashier Shift.
5. Implement Sale and Sale Items.
6. Integrate inventory deduction.
7. Implement Payment.
8. Implement Discount.
9. Implement Refund and Return.
10. Implement Receipt.
11. Implement Cash In / Cash Out.
12. Implement Hold Sale.
13. Implement Void Sale.
14. Add permissions.
15. Add Swagger documentation.
16. Add automated tests.
17. Run database migrations.
18. Run typecheck, lint, tests, and production build.

Do not implement Phase 4 financial reports or advanced accounting yet.

# 19. Completion Checklist

- [ ] Register management works.
- [ ] Cashier shifts work.
- [ ] Sales creation works.
- [ ] Sale calculations are correct.
- [ ] Multiple sale items work.
- [ ] Split payments work.
- [ ] Cash change is calculated correctly.
- [ ] Inventory is deducted exactly once.
- [ ] Stock movements are recorded.
- [ ] Discounts work.
- [ ] Refunds work.
- [ ] Returned inventory is handled correctly.
- [ ] Receipts can be retrieved and reprinted.
- [ ] Cash in/out works.
- [ ] Held sales work.
- [ ] Sale voiding works.
- [ ] Authorization works.
- [ ] Store-level access works.
- [ ] Duplicate transactions are prevented.
- [ ] Concurrent operations are safe.
- [ ] Financial calculations use Decimal.
- [ ] Tests pass.
- [ ] TypeScript checks pass.
- [ ] ESLint passes.
- [ ] Production build succeeds.

# Final Instructions

Work directly in the existing project.

Keep the code simple and consistent with previous phases.

Do not recreate existing modules.

Do not refactor unrelated functionality.

Do not skip testing.

Do not implement Phase 4 prematurely.

If a business rule is ambiguous, document the assumption before implementation.

At completion, report:

1. Modules implemented.
2. Database changes.
3. API endpoints.
4. Sales and payment workflows.
5. Inventory integration.
6. Security and financial safeguards.
7. Test and build results.
8. Known limitations.

Start by inspecting the existing codebase.
