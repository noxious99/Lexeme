-- AlterTable
ALTER TABLE "user_journeys" ADD COLUMN     "exam_on" DATE;

-- AlterTable
ALTER TABLE "user_word_progress" ADD COLUMN     "difficulty" DOUBLE PRECISION,
ADD COLUMN     "due_at" TIMESTAMP(3),
ADD COLUMN     "reps" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "stability" DOUBLE PRECISION;

-- CreateTable
CREATE TABLE "reviews" (
    "review_id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "word_id" UUID NOT NULL,
    "session_id" UUID NOT NULL,
    "grade" "ReviewGrade" NOT NULL,
    "reviewed_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "counted" BOOLEAN NOT NULL,
    "before_mastery" INTEGER NOT NULL,
    "before_miss_count" INTEGER NOT NULL,
    "before_reps" INTEGER NOT NULL,
    "before_stability" DOUBLE PRECISION,
    "before_difficulty" DOUBLE PRECISION,
    "before_due_at" TIMESTAMP(3),
    "before_reviewed_at" TIMESTAMP(3),

    CONSTRAINT "reviews_pkey" PRIMARY KEY ("review_id")
);

-- CreateTable
CREATE TABLE "learner_sentences" (
    "sentence_id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "word_id" UUID NOT NULL,
    "text" TEXT NOT NULL,
    "grade" "ReviewGrade" NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "learner_sentences_pkey" PRIMARY KEY ("sentence_id")
);

-- CreateIndex
CREATE INDEX "reviews_user_id_reviewed_at_idx" ON "reviews"("user_id", "reviewed_at");

-- CreateIndex
CREATE INDEX "reviews_word_id_idx" ON "reviews"("word_id");

-- CreateIndex
CREATE INDEX "learner_sentences_user_id_word_id_created_at_idx" ON "learner_sentences"("user_id", "word_id", "created_at");

-- AddForeignKey
ALTER TABLE "reviews" ADD CONSTRAINT "reviews_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("user_id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "reviews" ADD CONSTRAINT "reviews_word_id_fkey" FOREIGN KEY ("word_id") REFERENCES "words"("word_id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "reviews" ADD CONSTRAINT "reviews_session_id_fkey" FOREIGN KEY ("session_id") REFERENCES "study_sessions"("session_id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "learner_sentences" ADD CONSTRAINT "learner_sentences_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("user_id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "learner_sentences" ADD CONSTRAINT "learner_sentences_word_id_fkey" FOREIGN KEY ("word_id") REFERENCES "words"("word_id") ON DELETE CASCADE ON UPDATE CASCADE;



-- Everyone already learning keeps what they had. Mastery becomes a memory of
-- roughly that strength, dated from the last time the word was reviewed, so
-- words nobody has looked at in months come up as due rather than as new.
UPDATE "user_word_progress"
SET "stability"  = CASE "mastery" WHEN 1 THEN 1.2 WHEN 2 THEN 6 ELSE 25 END,
    "difficulty" = LEAST(10, 5 + "miss_count"),
    "reps"       = 1,
    "last_reviewed_at" = COALESCE("last_reviewed_at", "updated_at"),
    "due_at"     = COALESCE("last_reviewed_at", "updated_at")
                   + (CASE "mastery" WHEN 1 THEN 1.2 WHEN 2 THEN 6 ELSE 25 END) * INTERVAL '1 day'
WHERE "mastery" > 0;

-- Definitions and example sentences the first import left empty. Only fills
-- gaps; anything already written is left alone.
UPDATE "words" SET "gloss" = 'Mournful, often to an exaggerated degree' WHERE "type" = 'SYSTEM' AND "word" = 'lugubrious' AND "gloss" IS NULL;
UPDATE "words" SET "gloss" = 'The lowest point of something' WHERE "type" = 'SYSTEM' AND "word" = 'nadir' AND "gloss" IS NULL;
UPDATE "words" SET "gloss" = 'Noisy and difficult to control; unruly' WHERE "type" = 'SYSTEM' AND "word" = 'obstreperous' AND "gloss" IS NULL;
UPDATE "words" SET "gloss" = 'Transparently clear; easy to understand' WHERE "type" = 'SYSTEM' AND "word" = 'pellucid' AND "gloss" IS NULL;
UPDATE "words" SET "gloss" = 'Most noticeable or important; standing out' WHERE "type" = 'SYSTEM' AND "word" = 'salient' AND "gloss" IS NULL;
UPDATE "words" SET "gloss" = 'Offence or annoyance at a perceived slight' WHERE "type" = 'SYSTEM' AND "word" = 'umbrage' AND "gloss" IS NULL;
UPDATE "words" SET "gloss" = 'To blame or insult in strong, abusive language' WHERE "type" = 'SYSTEM' AND "word" = 'vituperate' AND "gloss" IS NULL;
UPDATE "words" SET "example" = 'She was reticent about her past, changing the subject whenever it came up.' WHERE "type" = 'SYSTEM' AND "word" = 'reticent' AND "example" IS NULL;
UPDATE "words" SET "example" = 'Out of deference to the older surgeon, the residents let her speak first.' WHERE "type" = 'SYSTEM' AND "word" = 'deference' AND "example" IS NULL;
UPDATE "words" SET "example" = 'The airline tried to mollify stranded passengers with meal vouchers.' WHERE "type" = 'SYSTEM' AND "word" = 'mollify' AND "example" IS NULL;
UPDATE "words" SET "example" = 'He gave generously to the museum, hoping to burnish a reputation the trial had dulled.' WHERE "type" = 'SYSTEM' AND "word" = 'burnish' AND "example" IS NULL;
UPDATE "words" SET "example" = 'The debate collapsed into invective, each side hurling insults instead of arguments.' WHERE "type" = 'SYSTEM' AND "word" = 'invective' AND "example" IS NULL;
UPDATE "words" SET "example" = 'One missed payment was enough to precipitate the collapse of the whole bank.' WHERE "type" = 'SYSTEM' AND "word" = 'precipitate' AND "example" IS NULL;
UPDATE "words" SET "example" = 'The treaty proscribes the testing of nuclear weapons anywhere on Earth.' WHERE "type" = 'SYSTEM' AND "word" = 'proscribe' AND "example" IS NULL;
UPDATE "words" SET "example" = 'His dilatory replies held up the contract until the buyer walked away.' WHERE "type" = 'SYSTEM' AND "word" = 'dilatory' AND "example" IS NULL;
UPDATE "words" SET "example" = 'With a furtive glance at the door, she slipped the letter into her sleeve.' WHERE "type" = 'SYSTEM' AND "word" = 'furtive' AND "example" IS NULL;
UPDATE "words" SET "example" = 'His parsimony was legendary: he reused envelopes and timed the lights.' WHERE "type" = 'SYSTEM' AND "word" = 'parsimony' AND "example" IS NULL;
UPDATE "words" SET "example" = 'Her succinct summary took one minute and left nothing out.' WHERE "type" = 'SYSTEM' AND "word" = 'succinct' AND "example" IS NULL;
UPDATE "words" SET "example" = 'With great forbearance, the teacher answered the same question a sixth time.' WHERE "type" = 'SYSTEM' AND "word" = 'forbearance' AND "example" IS NULL;
UPDATE "words" SET "example" = 'The province became autonomous, writing its own laws and collecting its own taxes.' WHERE "type" = 'SYSTEM' AND "word" = 'autonomous' AND "example" IS NULL;
UPDATE "words" SET "example" = 'The obstreperous crowd drowned out the speaker and had to be cleared from the hall.' WHERE "type" = 'SYSTEM' AND "word" = 'obstreperous' AND "example" IS NULL;
UPDATE "words" SET "example" = 'Rather than answer the criticism, he began to vituperate the critic.' WHERE "type" = 'SYSTEM' AND "word" = 'vituperate' AND "example" IS NULL;
UPDATE "words" SET "pos" = 'adj' WHERE "type" = 'SYSTEM' AND "word" = 'obstreperous' AND "pos" IS NULL;
UPDATE "words" SET "pos" = 'verb' WHERE "type" = 'SYSTEM' AND "word" = 'vituperate' AND "pos" IS NULL;
