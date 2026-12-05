# Role

Act as a Senior Node.js, TypeScript, PostgreSQL, and POS Inventory Management Developer.

You are working on an existing POS backend project that has completed Phase 1: Core Management.

Your task is to implement Phase 2: Inventory Management.

IMPORTANT:

- Inspect the existing codebase before making changes.
- Reuse existing Store, User, Product, Supplier, Unit, and authentication modules.
- Do not recreate existing modules.
- Follow existing architecture and coding conventions.
- Implement actual working code, not pseudocode.
- Avoid overengineering.
- Do not introduce unnecessary dependencies or abstractions.

# 1. Technology Stack

Use the existing technology:

- Node.js
- TypeScript
- Express.js
- PostgreSQL
- Prisma ORM
- Zod
- Pino
- Vitest
- Supertest

# 2. Modules to Implement

Implement these 8 modules:

1. Warehouse
2. Stock
3. Stock Movement
4. Stock Adjustment
5. Purchase Order
6. Goods Receipt
7. Stock Transfer
8. Stock Count

Each module should follow the existing project structure.

Example:

modules/
inventory/
inventory.routes.ts
inventory.controller.ts
inventory.service.ts
inventory.schema.ts

Keep the structure simple. Related functionality can share a module when appropriate.

# 3. Database Design

Use Prisma and PostgreSQL.

General rules:

- UUID primary keys.
- createdAt and updatedAt.
- Decimal for quantities where fractional units are supported.
- Decimal for monetary values.
- Appropriate database indexes.
- Foreign key constraints.
- Use database transactions for stock operations.
- Never trust stock quantities submitted by the frontend.
- Record every stock-changing operation.
- Prevent negative stock unless explicitly enabled by business settings.

# 4. Warehouse Module

Create Warehouse.

Fields:

- id
- storeId
- name
- code
- description
- address
- isDefault
- isActive
- createdAt
- updatedAt

Requirements:

- A store can have multiple warehouses.
- Each warehouse belongs to one store.
- Warehouse code must be unique within its store.
- Support default warehouse.
- Only one default warehouse per store.
- Support activate and deactivate.
- Prevent deletion if stock or historical transactions exist.
- Enforce store access permissions.

# 5. Stock Module

Create stock tracking for products in each warehouse.

Fields:

- id
- warehouseId
- productId
- quantity
- reservedQuantity
- createdAt
- updatedAt

Requirements:

- Track product quantity per warehouse.
- A product can exist in multiple warehouses.
- Prevent duplicate warehouse-product records.
- Use Decimal for quantity.
- Available quantity = quantity - reservedQuantity.
- Prevent negative stock by default.
- Support stock lookup by product, warehouse, SKU, and barcode.
- Support low-stock queries using configurable thresholds.
- Never allow ordinary API requests to directly overwrite stock quantities.
- Stock changes must happen through approved inventory operations.

Important:
Stock is the current balance. Stock Movement is the historical record.

Do not use Stock Movement records alone to calculate stock on every request.

# 6. Stock Movement Module

Create a permanent history of inventory changes.

Fields:

- id
- warehouseId
- productId
- type
- quantity
- beforeQuantity
- afterQuantity
- referenceType
- referenceId
- note
- createdBy
- createdAt

Movement types:

- PURCHASE
- SALE
- SALE_RETURN
- PURCHASE_RETURN
- TRANSFER_IN
- TRANSFER_OUT
- ADJUSTMENT_IN
- ADJUSTMENT_OUT
- OPENING_STOCK
- STOCK_COUNT

Requirements:

- Record every stock increase and decrease.
- Never modify or delete completed movement records.
- Every movement must reference its source transaction when applicable.
- Store the quantity before and after movement.
- Record the responsible user.
- Use database transactions when updating Stock and creating Stock Movement.
- Prevent duplicate processing of the same operation.
- Support filtering by date, product, warehouse, movement type, and reference.

# 7. Stock Adjustment Module

Allow authorized users to manually correct stock.

Fields:

- id
- adjustmentNumber
- warehouseId
- reason
- note
- status
- createdBy
- approvedBy
- approvedAt
- createdAt
- updatedAt

Adjustment items:

- id
- adjustmentId
- productId
- systemQuantity
- countedQuantity
- difference
- unitCost

Statuses:

- DRAFT
- APPROVED
- CANCELLED

Requirements:

- Create adjustment drafts.
- Add and remove adjustment items before approval.
- Calculate differences on the server.
- Require authorization to approve.
- Update Stock when approved.
- Create Stock Movement for each adjusted product.
- Approval must happen inside a database transaction.
- Prevent approval more than once.
- Do not allow editing approved adjustments.
- Record who approved the adjustment.

# 8. Purchase Order Module

Allow stores to order products from suppliers.

Fields:

- id
- orderNumber
- storeId
- supplierId
- warehouseId
- orderDate
- expectedDate
- status
- subtotal
- discountAmount
- taxAmount
- totalAmount
- note
- createdBy
- approvedBy
- createdAt
- updatedAt

Purchase order items:

- id
- purchaseOrderId
- productId
- quantity
- receivedQuantity
- unitCost
- discountAmount
- taxAmount
- totalAmount

Statuses:

- DRAFT
- APPROVED
- PARTIALLY_RECEIVED
- RECEIVED
- CANCELLED

Requirements:

- Create purchase orders.
- Add and remove products.
- Calculate totals on the backend.
- Validate product and supplier.
- Support expected delivery date.
- Support approval.
- Support partial receiving.
- Prevent receiving more than the outstanding quantity unless explicitly authorized.
- Preserve historical product costs.
- Do not increase stock when a purchase order is created.
- Increase stock only when goods are received.

# 9. Goods Receipt Module

Record products received from suppliers.

Fields:

- id
- receiptNumber
- purchaseOrderId
- warehouseId
- supplierId
- receiptDate
- status
- note
- receivedBy
- createdAt

Goods receipt items:

- id
- goodsReceiptId
- productId
- orderedQuantity
- receivedQuantity
- unitCost

Statuses:

- DRAFT
- COMPLETED
- CANCELLED

Requirements:

- Receive products against approved purchase orders.
- Support partial deliveries.
- Support multiple receipts for one purchase order.
- Validate outstanding quantities.
- Update receivedQuantity on purchase order items.
- Update Stock.
- Create Stock Movement.
- Update purchase order status.
- Perform all stock and receipt updates inside one database transaction.
- Prevent duplicate receiving.
- Never modify completed receipt records.
- Preserve actual received cost.

# 10. Stock Transfer Module

Allow stock transfers between warehouses.

Fields:

- id
- transferNumber
- fromWarehouseId
- toWarehouseId
- status
- transferDate
- note
- createdBy
- approvedBy
- createdAt
- updatedAt

Transfer items:

- id
- transferId
- productId
- quantity

Statuses:

- DRAFT
- APPROVED
- IN_TRANSIT
- COMPLETED
- CANCELLED

Requirements:

- Transfer products between warehouses.
- Both warehouses must belong to authorized stores.
- Source and destination must be different.
- Validate available stock.
- Prevent negative stock.
- Support approval.
- For a simple initial implementation, stock can move atomically from source to destination on completion.
- If using IN_TRANSIT, track stock as in-transit separately and prevent double deduction.
- Create TRANSFER_OUT and TRANSFER_IN movements.
- Use database transactions.
- Prevent duplicate completion.
- Do not allow editing completed transfers.

# 11. Stock Count Module

Allow physical stock counting.

Fields:

- id
- countNumber
- warehouseId
- status
- countDate
- note
- createdBy
- approvedBy
- createdAt
- updatedAt

Stock count items:

- id
- stockCountId
- productId
- systemQuantity
- countedQuantity
- difference

Statuses:

- DRAFT
- IN_PROGRESS
- COMPLETED
- CANCELLED

Requirements:

- Start a stock count for a warehouse.
- Record system quantity when counting begins.
- Allow entering physical counted quantities.
- Calculate differences on the backend.
- Support partial counting.
- Require approval before applying differences.
- Update stock after approval.
- Create Stock Movement for differences.
- Prevent duplicate approval.
- Prevent changes after completion.
- Keep the original count and final result for auditing.

Important:
Define how concurrent sales and inventory movements affect stock counts. Do not silently overwrite stock changes that happen while counting is in progress. At approval, use a documented strategy to preserve intervening movements and apply only the intended adjustment.

# 12. Inventory Business Rules

These rules are mandatory:

1. Stock quantity must be maintained per warehouse and product.
2. Every stock change must create a Stock Movement record.
3. Stock updates and movement creation must be atomic.
4. Use database transactions.
5. Prevent duplicate transaction processing.
6. Prevent negative stock by default.
7. Do not delete historical stock movements.
8. Use Decimal for quantities and money.
9. Validate store and warehouse ownership.
10. Only authorized users can approve inventory operations.
11. Maintain an audit trail.
12. Do not allow direct stock modification through ordinary CRUD endpoints.

For concurrent operations:

- Use appropriate transaction isolation or row locking.
- Prevent race conditions when two users update the same stock.
- Use conditional database updates or locking to prevent overselling.
- Handle Prisma transaction conflicts safely.
- Retry only operations that are safe to retry.
- Use idempotency for operations that may be submitted more than once.

# 13. API Endpoints

Use:

/api/v1

Create REST APIs for:

Warehouse:

- GET /warehouses
- POST /warehouses
- GET /warehouses/:id
- PATCH /warehouses/:id
- DELETE /warehouses/:id

Stock:

- GET /inventory
- GET /inventory/:productId
- GET /inventory/warehouse/:warehouseId
- GET /inventory/low-stock

Stock Movement:

- GET /stock-movements
- GET /stock-movements/:id

Stock Adjustment:

- GET /stock-adjustments
- POST /stock-adjustments
- GET /stock-adjustments/:id
- PATCH /stock-adjustments/:id
- POST /stock-adjustments/:id/approve
- POST /stock-adjustments/:id/cancel

Purchase Order:

- GET /purchase-orders
- POST /purchase-orders
- GET /purchase-orders/:id
- PATCH /purchase-orders/:id
- POST /purchase-orders/:id/approve
- POST /purchase-orders/:id/cancel

Goods Receipt:

- GET /goods-receipts
- POST /goods-receipts
- GET /goods-receipts/:id
- POST /goods-receipts/:id/complete

Stock Transfer:

- GET /stock-transfers
- POST /stock-transfers
- GET /stock-transfers/:id
- POST /stock-transfers/:id/approve
- POST /stock-transfers/:id/complete
- POST /stock-transfers/:id/cancel

Stock Count:

- GET /stock-counts
- POST /stock-counts
- GET /stock-counts/:id
- PATCH /stock-counts/:id
- POST /stock-counts/:id/approve
- POST /stock-counts/:id/cancel

Follow existing response conventions, pagination, validation, and authorization middleware.

Adjust endpoints if the existing project already uses different conventions.

# 14. Permissions

Add inventory permissions to the existing RBAC system.

Examples:

- warehouses.view
- warehouses.create
- warehouses.update
- warehouses.delete
- inventory.view
- inventory.adjust
- inventory.transfer
- inventory.count
- inventory.approve
- stock_movements.view
- purchase_orders.view
- purchase_orders.create
- purchase_orders.approve
- goods_receipts.create
- goods_receipts.complete

Assign permissions to appropriate roles.

Do not give all permissions to cashiers.

# 15. Testing

Write tests for:

- Warehouse CRUD.
- Store-level warehouse access.
- Stock creation.
- Stock increase and decrease.
- Negative stock prevention.
- Stock movement creation.
- Stock adjustment approval.
- Purchase order calculations.
- Partial goods receiving.
- Duplicate goods receipt prevention.
- Stock transfer.
- Stock count differences.
- Concurrent stock updates.
- Authorization.
- Invalid status transitions.

Use an isolated test database.

# 16. Implementation Order

Implement in this sequence:

1. Inspect Phase 1 models and services.
2. Design inventory database relationships.
3. Implement Warehouse.
4. Implement Stock and Stock Movement.
5. Implement Stock Adjustment.
6. Implement Purchase Order.
7. Implement Goods Receipt.
8. Implement Stock Transfer.
9. Implement Stock Count.
10. Add inventory permissions.
11. Add API documentation.
12. Add tests.
13. Run migrations.
14. Run typecheck, lint, tests, and production build.

Do not implement sales, payments, refunds, or cashier operations yet. Those belong to Phase 3.

# 17. Completion Checklist

- [ ] Warehouse management works.
- [ ] Stock is tracked per warehouse.
- [ ] Stock movements are recorded.
- [ ] Stock adjustments work.
- [ ] Purchase orders work.
- [ ] Partial goods receiving works.
- [ ] Stock transfers work.
- [ ] Stock counts work.
- [ ] Stock cannot be accidentally modified.
- [ ] Negative stock is prevented by default.
- [ ] Concurrent stock updates are safe.
- [ ] All inventory operations are transactional.
- [ ] Authorization works.
- [ ] Store access is enforced.
- [ ] API documentation is updated.
- [ ] Tests pass.
- [ ] TypeScript checks pass.
- [ ] ESLint passes.
- [ ] Production build succeeds.

# Final Instructions

Work directly in the existing codebase.

Keep the code simple and consistent with Phase 1.

Do not refactor unrelated modules.

Do not create unnecessary abstractions.

Do not implement Phase 3 prematurely.

If a business rule is ambiguous, document the assumption before implementing it.

At completion, report:

1. Modules implemented.
2. Database changes.
3. API endpoints.
4. Inventory business rules.
5. Tests and build results.
6. Any remaining limitations.

Start by inspecting the existing project.
