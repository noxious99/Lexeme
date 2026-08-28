-- A word is unique inside its collection, not across the whole table, so two
-- learners can each add the same word to their own reading.
DROP INDEX "words_word_key";
CREATE UNIQUE INDEX "words_collection_id_word_key" ON "words"("collection_id", "word");
