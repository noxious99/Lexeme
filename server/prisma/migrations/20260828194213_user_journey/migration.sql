-- CreateTable
CREATE TABLE "user_journeys" (
    "journey_id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "collection_id" UUID NOT NULL,
    "daily_goal" INTEGER NOT NULL DEFAULT 24,
    "started_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "position" INTEGER NOT NULL DEFAULT 0,
    "last_opened_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "user_journeys_pkey" PRIMARY KEY ("journey_id")
);

-- CreateIndex
CREATE INDEX "user_journeys_user_id_idx" ON "user_journeys"("user_id");

-- CreateIndex
CREATE UNIQUE INDEX "user_journeys_user_id_collection_id_key" ON "user_journeys"("user_id", "collection_id");

-- AddForeignKey
ALTER TABLE "user_journeys" ADD CONSTRAINT "user_journeys_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("user_id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "user_journeys" ADD CONSTRAINT "user_journeys_collection_id_fkey" FOREIGN KEY ("collection_id") REFERENCES "collections"("collection_id") ON DELETE CASCADE ON UPDATE CASCADE;
