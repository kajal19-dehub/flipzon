ALTER TABLE "Purchase"
  ALTER COLUMN "userId" DROP NOT NULL,
  ADD COLUMN "guestHash" TEXT,
  ADD COLUMN "guestEmail" TEXT,
  ADD CONSTRAINT "Purchase_owner_check" CHECK (
    ("userId" IS NOT NULL AND "guestHash" IS NULL AND "guestEmail" IS NULL)
    OR ("userId" IS NULL AND "guestHash" IS NOT NULL AND "guestEmail" IS NOT NULL)
  );
CREATE INDEX "Purchase_guestHash_idx" ON "Purchase"("guestHash");
