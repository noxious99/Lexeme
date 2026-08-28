-- CreateSchema
CREATE SCHEMA IF NOT EXISTS "public";

-- CreateEnum
CREATE TYPE "public"."ContentType" AS ENUM ('SYSTEM', 'USER');

-- CreateEnum
CREATE TYPE "public"."UserType" AS ENUM ('GUEST', 'MEMBER', 'ADMIN');

-- CreateEnum
CREATE TYPE "public"."WordSource" AS ENUM ('B', 'G', 'M', 'K', 'BL');

-- CreateTable
CREATE TABLE "public"."collections" (
    "collection_id" SERIAL NOT NULL,
    "collection_name" TEXT NOT NULL,
    "type" "public"."ContentType" NOT NULL DEFAULT 'SYSTEM',
    "hue" TEXT,
    "daily_goal" INTEGER,
    "blurb" TEXT,
    "owner_id" UUID,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "collections_pkey" PRIMARY KEY ("collection_id")
);

-- CreateTable
CREATE TABLE "public"."user_word_progress" (
    "progress_id" SERIAL NOT NULL,
    "user_id" UUID NOT NULL,
    "word_id" INTEGER NOT NULL,
    "mastery" INTEGER NOT NULL DEFAULT 0,
    "miss_count" INTEGER NOT NULL DEFAULT 0,
    "note" TEXT,
    "last_reviewed_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "user_word_progress_pkey" PRIMARY KEY ("progress_id")
);

-- CreateTable
CREATE TABLE "public"."users" (
    "user_id" UUID NOT NULL,
    "username" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "password_hash" TEXT NOT NULL,
    "type" "public"."UserType" NOT NULL DEFAULT 'GUEST',
    "verified" BOOLEAN NOT NULL DEFAULT false,
    "display_name" TEXT,
    "last_login_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "users_pkey" PRIMARY KEY ("user_id")
);

-- CreateTable
CREATE TABLE "public"."words" (
    "word_id" SERIAL NOT NULL,
    "word" TEXT NOT NULL,
    "collection_id" INTEGER NOT NULL,
    "type" "public"."ContentType" NOT NULL DEFAULT 'SYSTEM',
    "rank" INTEGER,
    "tier" INTEGER,
    "pos" TEXT,
    "gloss" TEXT,
    "example" TEXT,
    "sources" "public"."WordSource"[],
    "ipa" TEXT,
    "senses" TEXT[],
    "morphs" JSONB,
    "origin" TEXT,
    "family" TEXT[],
    "audio" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "words_pkey" PRIMARY KEY ("word_id")
);

-- CreateIndex
CREATE UNIQUE INDEX "collections_owner_id_collection_name_key" ON "public"."collections"("owner_id" ASC, "collection_name" ASC);

-- CreateIndex
CREATE INDEX "collections_owner_id_idx" ON "public"."collections"("owner_id" ASC);

-- CreateIndex
CREATE INDEX "user_word_progress_user_id_idx" ON "public"."user_word_progress"("user_id" ASC);

-- CreateIndex
CREATE UNIQUE INDEX "user_word_progress_user_id_word_id_key" ON "public"."user_word_progress"("user_id" ASC, "word_id" ASC);

-- CreateIndex
CREATE UNIQUE INDEX "users_email_key" ON "public"."users"("email" ASC);

-- CreateIndex
CREATE UNIQUE INDEX "users_username_key" ON "public"."users"("username" ASC);

-- CreateIndex
CREATE INDEX "words_collection_id_idx" ON "public"."words"("collection_id" ASC);

-- CreateIndex
CREATE INDEX "words_rank_idx" ON "public"."words"("rank" ASC);

-- CreateIndex
CREATE INDEX "words_tier_idx" ON "public"."words"("tier" ASC);

-- CreateIndex
CREATE UNIQUE INDEX "words_word_key" ON "public"."words"("word" ASC);

-- AddForeignKey
ALTER TABLE "public"."collections" ADD CONSTRAINT "collections_owner_id_fkey" FOREIGN KEY ("owner_id") REFERENCES "public"."users"("user_id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."user_word_progress" ADD CONSTRAINT "user_word_progress_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "public"."users"("user_id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."user_word_progress" ADD CONSTRAINT "user_word_progress_word_id_fkey" FOREIGN KEY ("word_id") REFERENCES "public"."words"("word_id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."words" ADD CONSTRAINT "words_collection_id_fkey" FOREIGN KEY ("collection_id") REFERENCES "public"."collections"("collection_id") ON DELETE CASCADE ON UPDATE CASCADE;

