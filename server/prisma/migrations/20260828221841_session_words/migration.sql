-- CreateEnum
CREATE TYPE "public"."ReviewGrade" AS ENUM ('MISS', 'HARD', 'GOOD', 'EASY');

-- CreateTable
CREATE TABLE "session_words" (
    "session_word_id" UUID NOT NULL,
    "session_id" UUID NOT NULL,
    "word_id" UUID NOT NULL,
    "position" INTEGER NOT NULL,
    "grade" "public"."ReviewGrade",
    "mastery_before" INTEGER,
    "mastery_after" INTEGER,
    "reviewed_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "session_words_pkey" PRIMARY KEY ("session_word_id")
);

-- CreateIndex
CREATE INDEX "session_words_session_id_idx" ON "session_words"("session_id");

-- CreateIndex
CREATE UNIQUE INDEX "session_words_session_id_word_id_key" ON "session_words"("session_id", "word_id");

-- AddForeignKey
ALTER TABLE "session_words" ADD CONSTRAINT "session_words_session_id_fkey" FOREIGN KEY ("session_id") REFERENCES "study_sessions"("session_id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "session_words" ADD CONSTRAINT "session_words_word_id_fkey" FOREIGN KEY ("word_id") REFERENCES "words"("word_id") ON DELETE CASCADE ON UPDATE CASCADE;
