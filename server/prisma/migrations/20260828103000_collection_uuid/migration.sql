-- Collections move from SERIAL ids to UUIDs, and every word is consolidated
-- into a single canonical collection. Written by hand rather than generated:
-- the generated version drops `words.collection_id`, which would orphan all
-- 431 existing rows.

-- The canonical collection's id is fixed so the seed stays idempotent.

-- 1. detach the foreign key while we reshape the columns
ALTER TABLE "words" DROP CONSTRAINT "words_collection_id_fkey";
DROP INDEX "words_collection_id_idx";

-- 2. add the replacement UUID columns alongside the old integer ones
ALTER TABLE "collections" ADD COLUMN "collection_id_uuid" UUID NOT NULL DEFAULT gen_random_uuid();
ALTER TABLE "words" ADD COLUMN "collection_id_uuid" UUID;

-- 3. create the canonical collection
INSERT INTO "collections"
  ("collection_id_uuid", "collection_name", "type", "hue", "daily_goal", "blurb", "created_at", "updated_at")
VALUES
  ('0192f0c1-6d3a-7b5e-8c2d-4f6a8b0c1d2e', 'GRE Essentials', 'SYSTEM', 'woad', 24,
   'Barron’s, GregMat, Magoosh, Kaplan and BrightLink merged and ranked by how often the word actually appears.',
   CURRENT_TIMESTAMP, CURRENT_TIMESTAMP);

-- 4. point every word at it
UPDATE "words" SET "collection_id_uuid" = '0192f0c1-6d3a-7b5e-8c2d-4f6a8b0c1d2e';

-- 5. drop the legacy collections, now unreferenced
DELETE FROM "collections" WHERE "collection_id_uuid" <> '0192f0c1-6d3a-7b5e-8c2d-4f6a8b0c1d2e';

-- 6. swap the UUID columns into place (drops the owned SERIAL sequence too)
ALTER TABLE "collections" DROP CONSTRAINT "collections_pkey";
ALTER TABLE "collections" DROP COLUMN "collection_id";
ALTER TABLE "collections" RENAME COLUMN "collection_id_uuid" TO "collection_id";
ALTER TABLE "collections" ALTER COLUMN "collection_id" DROP DEFAULT;
ALTER TABLE "collections" ADD CONSTRAINT "collections_pkey" PRIMARY KEY ("collection_id");

ALTER TABLE "words" DROP COLUMN "collection_id";
ALTER TABLE "words" RENAME COLUMN "collection_id_uuid" TO "collection_id";
ALTER TABLE "words" ALTER COLUMN "collection_id" SET NOT NULL;

-- 7. restore the index and foreign key
CREATE INDEX "words_collection_id_idx" ON "words"("collection_id");
ALTER TABLE "words" ADD CONSTRAINT "words_collection_id_fkey"
  FOREIGN KEY ("collection_id") REFERENCES "collections"("collection_id")
  ON DELETE CASCADE ON UPDATE CASCADE;
