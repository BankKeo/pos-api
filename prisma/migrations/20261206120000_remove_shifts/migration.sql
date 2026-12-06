-- Store cash transactions directly against a store and optional register.
ALTER TABLE "cash_transactions" ADD COLUMN "storeId" UUID;
ALTER TABLE "cash_transactions" ADD COLUMN "registerId" UUID;

UPDATE "cash_transactions" ct
SET "storeId" = sh."storeId",
    "registerId" = sh."registerId"
FROM "shifts" sh
WHERE sh."id" = ct."shiftId";

UPDATE "cash_transactions"
SET "storeId" = (SELECT "id" FROM "stores" ORDER BY "createdAt" ASC LIMIT 1)
WHERE "storeId" IS NULL;

ALTER TABLE "cash_transactions" ALTER COLUMN "storeId" SET NOT NULL;

-- Remove shift references from dependent tables.
ALTER TABLE "sales" DROP CONSTRAINT "sales_shiftId_fkey";
ALTER TABLE "sales" DROP CONSTRAINT "sales_voidShiftId_fkey";
DROP INDEX "sales_shiftId_idx";
ALTER TABLE "sales" DROP COLUMN "shiftId";
ALTER TABLE "sales" DROP COLUMN "voidShiftId";

ALTER TABLE "refunds" DROP CONSTRAINT "refunds_shiftId_fkey";
DROP INDEX "refunds_shiftId_idx";
ALTER TABLE "refunds" DROP COLUMN "shiftId";

ALTER TABLE "held_sales" DROP CONSTRAINT "held_sales_shiftId_fkey";
DROP INDEX "held_sales_shiftId_idx";
ALTER TABLE "held_sales" DROP COLUMN "shiftId";

ALTER TABLE "cash_transactions" DROP CONSTRAINT "cash_transactions_shiftId_fkey";
DROP INDEX "cash_transactions_shiftId_idx";
ALTER TABLE "cash_transactions" DROP COLUMN "shiftId";

-- Drop the shifts module storage entirely.
DROP TABLE "shifts";
DROP TYPE "ShiftStatus";

-- Indexes and relations for the new cash transaction ownership.
CREATE INDEX "cash_transactions_storeId_idx" ON "cash_transactions"("storeId");
CREATE INDEX "cash_transactions_registerId_idx" ON "cash_transactions"("registerId");

ALTER TABLE "cash_transactions" ADD CONSTRAINT "cash_transactions_storeId_fkey" FOREIGN KEY ("storeId") REFERENCES "stores"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "cash_transactions" ADD CONSTRAINT "cash_transactions_registerId_fkey" FOREIGN KEY ("registerId") REFERENCES "registers"("id") ON DELETE SET NULL ON UPDATE CASCADE;
