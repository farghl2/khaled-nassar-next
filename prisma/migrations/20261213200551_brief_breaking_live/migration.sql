-- Spec 06 (daily brief, breaking and live): ERD Area 4 with the changes in spec 06 §6.
-- btree_gist lets one EXCLUDE constraint compare the language enum and a time range (needs btree_gist 1.7, PostgreSQL 16+).
CREATE EXTENSION IF NOT EXISTS btree_gist;

-- CreateEnum
CREATE TYPE "brief_status" AS ENUM ('draft', 'scheduled', 'published');

-- CreateEnum
CREATE TYPE "live_status" AS ENUM ('live', 'ended');

-- CreateTable
CREATE TABLE "daily_brief" (
    "id" UUID NOT NULL,
    "language" "language" NOT NULL,
    "brief_date" DATE NOT NULL,
    "status" "brief_status" NOT NULL DEFAULT 'draft',
    "scheduled_at" TIMESTAMPTZ,
    "published_at" TIMESTAMPTZ,
    "audio_media_id" UUID,
    "created_by" UUID NOT NULL,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "daily_brief_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "brief_item" (
    "id" UUID NOT NULL,
    "brief_id" UUID NOT NULL,
    "position" INTEGER NOT NULL,
    "article_id" UUID,
    "what_happened" TEXT NOT NULL,
    "why_it_matters" TEXT NOT NULL,
    "my_take" TEXT,

    CONSTRAINT "brief_item_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "breaking_alert" (
    "id" UUID NOT NULL,
    "language" "language" NOT NULL,
    "article_id" UUID,
    "live_coverage_id" UUID,
    "starts_at" TIMESTAMPTZ NOT NULL,
    "ends_at" TIMESTAMPTZ NOT NULL,
    "created_by" UUID,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "breaking_alert_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "live_coverage" (
    "id" UUID NOT NULL,
    "slug" TEXT NOT NULL,
    "language" "language" NOT NULL,
    "title" TEXT NOT NULL,
    "pinned_summary" TEXT NOT NULL,
    "summary_updated_at" TIMESTAMPTZ NOT NULL,
    "status" "live_status" NOT NULL DEFAULT 'live',
    "article_id" UUID,
    "started_at" TIMESTAMPTZ NOT NULL,
    "ended_at" TIMESTAMPTZ,
    "created_by" UUID NOT NULL,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "live_coverage_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "live_update" (
    "id" UUID NOT NULL,
    "live_coverage_id" UUID NOT NULL,
    "client_id" UUID NOT NULL,
    "text" TEXT NOT NULL,
    "image_id" UUID,
    "is_key" BOOLEAN NOT NULL DEFAULT false,
    "posted_at" TIMESTAMPTZ NOT NULL,
    "posted_by" UUID NOT NULL,
    "edited_at" TIMESTAMPTZ,

    CONSTRAINT "live_update_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "daily_brief_language_status_scheduled_at_idx" ON "daily_brief"("language", "status", "scheduled_at");

-- CreateIndex
CREATE UNIQUE INDEX "daily_brief_language_brief_date_key" ON "daily_brief"("language", "brief_date");

-- CreateIndex
CREATE INDEX "brief_item_article_id_idx" ON "brief_item"("article_id");

-- CreateIndex
CREATE UNIQUE INDEX "brief_item_brief_id_position_key" ON "brief_item"("brief_id", "position");

-- CreateIndex
CREATE INDEX "breaking_alert_language_ends_at_idx" ON "breaking_alert"("language", "ends_at");

-- CreateIndex
CREATE INDEX "breaking_alert_article_id_idx" ON "breaking_alert"("article_id");

-- CreateIndex
CREATE INDEX "breaking_alert_live_coverage_id_idx" ON "breaking_alert"("live_coverage_id");

-- CreateIndex
CREATE UNIQUE INDEX "live_coverage_slug_key" ON "live_coverage"("slug");

-- CreateIndex
CREATE INDEX "live_coverage_status_started_at_idx" ON "live_coverage"("status", "started_at" DESC);

-- CreateIndex
CREATE UNIQUE INDEX "live_update_client_id_key" ON "live_update"("client_id");

-- CreateIndex
CREATE INDEX "live_update_live_coverage_id_posted_at_id_idx" ON "live_update"("live_coverage_id", "posted_at" DESC, "id" DESC);

-- AddForeignKey
ALTER TABLE "daily_brief" ADD CONSTRAINT "daily_brief_audio_media_id_fkey" FOREIGN KEY ("audio_media_id") REFERENCES "media"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "daily_brief" ADD CONSTRAINT "daily_brief_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "app_user"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "brief_item" ADD CONSTRAINT "brief_item_brief_id_fkey" FOREIGN KEY ("brief_id") REFERENCES "daily_brief"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "brief_item" ADD CONSTRAINT "brief_item_article_id_fkey" FOREIGN KEY ("article_id") REFERENCES "article"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "breaking_alert" ADD CONSTRAINT "breaking_alert_article_id_fkey" FOREIGN KEY ("article_id") REFERENCES "article"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "breaking_alert" ADD CONSTRAINT "breaking_alert_live_coverage_id_fkey" FOREIGN KEY ("live_coverage_id") REFERENCES "live_coverage"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "breaking_alert" ADD CONSTRAINT "breaking_alert_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "app_user"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "live_coverage" ADD CONSTRAINT "live_coverage_article_id_fkey" FOREIGN KEY ("article_id") REFERENCES "article"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "live_coverage" ADD CONSTRAINT "live_coverage_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "app_user"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "live_update" ADD CONSTRAINT "live_update_live_coverage_id_fkey" FOREIGN KEY ("live_coverage_id") REFERENCES "live_coverage"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "live_update" ADD CONSTRAINT "live_update_image_id_fkey" FOREIGN KEY ("image_id") REFERENCES "media"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "live_update" ADD CONSTRAINT "live_update_posted_by_fkey" FOREIGN KEY ("posted_by") REFERENCES "app_user"("id") ON DELETE RESTRICT ON UPDATE CASCADE;


-- Rules Prisma can't express (spec 06 §6).

-- A scheduled brief has its time; a published one its publish time.
ALTER TABLE "daily_brief" ADD CONSTRAINT "daily_brief_scheduled_needs_time_check" CHECK ("status" <> 'scheduled' OR "scheduled_at" IS NOT NULL);
ALTER TABLE "daily_brief" ADD CONSTRAINT "daily_brief_published_needs_time_check" CHECK ("status" <> 'published' OR "published_at" IS NOT NULL);

-- Items 1 to 5 and their text lengths (also checked by zod and the domain).
ALTER TABLE "brief_item" ADD CONSTRAINT "brief_item_position_check" CHECK ("position" BETWEEN 1 AND 5);
ALTER TABLE "brief_item" ADD CONSTRAINT "brief_item_text_length_check" CHECK (
  char_length("what_happened") BETWEEN 1 AND 200
  AND char_length("why_it_matters") BETWEEN 1 AND 300
  AND char_length("my_take") BETWEEN 1 AND 300
);

-- An alert points to an article, a live coverage or both (spec 06 §2.6), ends after it starts,
-- and never overlaps another alert in its language: a replace ends the old range at the instant
-- the new one starts, and [) ranges that touch don't overlap.
ALTER TABLE "breaking_alert" ADD CONSTRAINT "breaking_alert_target_check" CHECK ("article_id" IS NOT NULL OR "live_coverage_id" IS NOT NULL);
ALTER TABLE "breaking_alert" ADD CONSTRAINT "breaking_alert_ends_after_start_check" CHECK ("ends_at" > "starts_at");
ALTER TABLE "breaking_alert" ADD CONSTRAINT "breaking_alert_one_per_language_excl"
  EXCLUDE USING gist ("language" WITH =, tstzrange("starts_at", "ends_at") WITH &&);

-- Live coverage: English slug, text lengths, ended ⇔ end time.
ALTER TABLE "live_coverage" ADD CONSTRAINT "live_coverage_slug_check"
  CHECK ("slug" ~ '^[a-z0-9]+(-[a-z0-9]+)*$' AND char_length("slug") BETWEEN 2 AND 80);
ALTER TABLE "live_coverage" ADD CONSTRAINT "live_coverage_text_length_check" CHECK (
  char_length("title") BETWEEN 5 AND 120 AND char_length("pinned_summary") BETWEEN 10 AND 600
);
ALTER TABLE "live_coverage" ADD CONSTRAINT "live_coverage_ended_date_check" CHECK (("status" = 'ended') = ("ended_at" IS NOT NULL));

ALTER TABLE "live_update" ADD CONSTRAINT "live_update_text_length_check" CHECK (char_length("text") BETWEEN 1 AND 1500);
