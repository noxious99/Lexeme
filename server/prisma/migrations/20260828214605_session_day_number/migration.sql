-- AlterTable: a sitting is a day of the learner's journey, not a calendar date
ALTER TABLE "study_sessions" ADD COLUMN "day_number" INTEGER NOT NULL DEFAULT 1;

-- Existing rows are one-per-date, so numbering them by date order is exact
WITH numbered AS (
  SELECT "session_id",
         ROW_NUMBER() OVER (PARTITION BY "user_id", "collection_id" ORDER BY "day") AS n
  FROM "study_sessions"
)
UPDATE "study_sessions" s
SET "day_number" = numbered.n
FROM numbered
WHERE s."session_id" = numbered."session_id";

-- The date no longer identifies a sitting; the journey day does
DROP INDEX "study_sessions_user_id_collection_id_day_key";
CREATE UNIQUE INDEX "study_sessions_user_id_collection_id_day_number_key"
  ON "study_sessions"("user_id", "collection_id", "day_number");
