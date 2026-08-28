-- Remaining integer surrogate keys become UUIDs: words.word_id and
-- user_word_progress.progress_id. Hand-written so the 431 words and 30
-- progress rows survive; the generated version would drop and recreate them.

-- 1. detach everything that references words.word_id
ALTER TABLE "user_word_progress" DROP CONSTRAINT "user_word_progress_word_id_fkey";
DROP INDEX "user_word_progress_user_id_word_id_key";

-- 2. new UUID key on words, carried across to the progress rows by join
ALTER TABLE "words" ADD COLUMN "word_id_uuid" UUID NOT NULL DEFAULT gen_random_uuid();
ALTER TABLE "user_word_progress" ADD COLUMN "word_id_uuid" UUID;

UPDATE "user_word_progress" p
   SET "word_id_uuid" = w."word_id_uuid"
  FROM "words" w
 WHERE p."word_id" = w."word_id";

-- 3. swap words.word_id
ALTER TABLE "words" DROP CONSTRAINT "words_pkey";
ALTER TABLE "words" DROP COLUMN "word_id";
ALTER TABLE "words" RENAME COLUMN "word_id_uuid" TO "word_id";
ALTER TABLE "words" ALTER COLUMN "word_id" DROP DEFAULT;
ALTER TABLE "words" ADD CONSTRAINT "words_pkey" PRIMARY KEY ("word_id");

-- 4. swap the progress table's foreign key column
ALTER TABLE "user_word_progress" DROP COLUMN "word_id";
ALTER TABLE "user_word_progress" RENAME COLUMN "word_id_uuid" TO "word_id";
ALTER TABLE "user_word_progress" ALTER COLUMN "word_id" SET NOT NULL;

-- 5. swap the progress table's own primary key
ALTER TABLE "user_word_progress" ADD COLUMN "progress_id_uuid" UUID NOT NULL DEFAULT gen_random_uuid();
ALTER TABLE "user_word_progress" DROP CONSTRAINT "user_word_progress_pkey";
ALTER TABLE "user_word_progress" DROP COLUMN "progress_id";
ALTER TABLE "user_word_progress" RENAME COLUMN "progress_id_uuid" TO "progress_id";
ALTER TABLE "user_word_progress" ALTER COLUMN "progress_id" DROP DEFAULT;
ALTER TABLE "user_word_progress" ADD CONSTRAINT "user_word_progress_pkey" PRIMARY KEY ("progress_id");

-- 6. restore the unique pair and the foreign key
CREATE UNIQUE INDEX "user_word_progress_user_id_word_id_key"
  ON "user_word_progress"("user_id", "word_id");
ALTER TABLE "user_word_progress" ADD CONSTRAINT "user_word_progress_word_id_fkey"
  FOREIGN KEY ("word_id") REFERENCES "words"("word_id")
  ON DELETE CASCADE ON UPDATE CASCADE;
