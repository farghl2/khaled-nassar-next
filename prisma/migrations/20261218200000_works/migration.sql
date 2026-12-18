-- Spec 10 phase 1 (proofread works and reviews): work and review (ERD Area 7), proofreading_request
-- (ERD Area 6), and reader uploads in media (spec 10 §2.1: uploaded_by / started_by may be null for a file
-- a reader sent with the proofreading form). review_request_link waits for phase 2 (A-WORK-03).
CREATE EXTENSION IF NOT EXISTS pg_trgm;
-- CreateEnum
CREATE TYPE "work_kind" AS ENUM ('proofreading', 'copy_editing', 'fact_checking', 'editorial_review');

-- CreateEnum
CREATE TYPE "review_source" AS ENUM ('manual', 'link');

-- AlterTable
ALTER TABLE "media" ALTER COLUMN "uploaded_by" DROP NOT NULL;

-- AlterTable
ALTER TABLE "media_upload" ADD COLUMN     "public_token_hash" TEXT,
ALTER COLUMN "started_by" DROP NOT NULL;

-- CreateTable
CREATE TABLE "work" (
    "id" UUID NOT NULL,
    "title_ar" TEXT,
    "title_en" TEXT,
    "author_ar" TEXT,
    "author_en" TEXT,
    "publisher_ar" TEXT,
    "publisher_en" TEXT,
    "genre_ar" TEXT,
    "genre_en" TEXT,
    "year" INTEGER NOT NULL,
    "book_language" "language" NOT NULL,
    "pages" INTEGER,
    "kinds" "work_kind"[],
    "note_ar" TEXT,
    "note_en" TEXT,
    "cover_media_id" UUID,
    "cover_hue" INTEGER NOT NULL,
    "link" TEXT,
    "is_visible" BOOLEAN NOT NULL DEFAULT true,
    "is_featured" BOOLEAN NOT NULL DEFAULT false,
    "position" INTEGER NOT NULL,
    "created_by" UUID,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "work_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "review" (
    "id" UUID NOT NULL,
    "work_id" UUID,
    "reviewer_name_ar" TEXT,
    "reviewer_name_en" TEXT,
    "reviewer_role_ar" TEXT,
    "reviewer_role_en" TEXT,
    "quote_ar" TEXT,
    "quote_en" TEXT,
    "review_date" DATE NOT NULL,
    "has_permission" BOOLEAN NOT NULL DEFAULT false,
    "permission_recorded_at" TIMESTAMPTZ,
    "permission_recorded_by" UUID,
    "is_visible" BOOLEAN NOT NULL DEFAULT false,
    "is_pinned" BOOLEAN NOT NULL DEFAULT false,
    "position" INTEGER NOT NULL,
    "source" "review_source" NOT NULL DEFAULT 'manual',
    "created_by" UUID,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "review_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "proofreading_request" (
    "id" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "contact" TEXT NOT NULL,
    "contact_kind" "contact_kind" NOT NULL,
    "book_title" TEXT NOT NULL,
    "book_language" "language" NOT NULL,
    "word_count" INTEGER,
    "kinds" "work_kind"[],
    "deadline" DATE,
    "note" TEXT,
    "sample_media_id" UUID,
    "sample_deleted_at" TIMESTAMPTZ,
    "language" "language" NOT NULL,
    "status" "inbox_status" NOT NULL DEFAULT 'unread',
    "is_suspected_spam" BOOLEAN NOT NULL DEFAULT false,
    "replied_at" TIMESTAMPTZ,
    "status_changed_at" TIMESTAMPTZ NOT NULL,
    "search_text" TEXT NOT NULL,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "proofreading_request_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "work_is_visible_is_featured_position_idx" ON "work"("is_visible", "is_featured" DESC, "position");

-- CreateIndex
CREATE INDEX "review_is_visible_is_pinned_position_idx" ON "review"("is_visible", "is_pinned" DESC, "position");

-- CreateIndex
CREATE INDEX "review_work_id_idx" ON "review"("work_id");

-- CreateIndex
CREATE INDEX "proofreading_request_is_suspected_spam_status_created_at_idx" ON "proofreading_request"("is_suspected_spam", "status", "created_at" DESC);

-- CreateIndex
CREATE INDEX "proofreading_request_status_changed_at_idx" ON "proofreading_request"("status_changed_at");

-- CreateIndex
CREATE INDEX "proofreading_request_contact_idx" ON "proofreading_request"("contact");

-- CreateIndex
CREATE INDEX "proofreading_request_search_text_trgm_idx" ON "proofreading_request" USING GIN ("search_text" gin_trgm_ops);

-- AddForeignKey
ALTER TABLE "work" ADD CONSTRAINT "work_cover_media_id_fkey" FOREIGN KEY ("cover_media_id") REFERENCES "media"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "work" ADD CONSTRAINT "work_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "app_user"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "review" ADD CONSTRAINT "review_work_id_fkey" FOREIGN KEY ("work_id") REFERENCES "work"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "review" ADD CONSTRAINT "review_permission_recorded_by_fkey" FOREIGN KEY ("permission_recorded_by") REFERENCES "app_user"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "review" ADD CONSTRAINT "review_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "app_user"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "proofreading_request" ADD CONSTRAINT "proofreading_request_sample_media_id_fkey" FOREIGN KEY ("sample_media_id") REFERENCES "media"("id") ON DELETE SET NULL ON UPDATE CASCADE;


-- Rules the database keeps even if code forgets (spec 10 §6).
ALTER TABLE "media" ADD CONSTRAINT "media_uploader_or_reader_file" CHECK ("uploaded_by" IS NOT NULL OR "bucket" = 'private');
ALTER TABLE "media_upload" ADD CONSTRAINT "media_upload_starter_or_token" CHECK ("started_by" IS NOT NULL OR "public_token_hash" IS NOT NULL);

ALTER TABLE "work" ADD CONSTRAINT "work_kinds_not_empty" CHECK (cardinality("kinds") >= 1);
ALTER TABLE "work" ADD CONSTRAINT "work_title_author_in_book_language" CHECK (
  ("book_language" = 'ar' AND "title_ar" IS NOT NULL AND "author_ar" IS NOT NULL)
  OR ("book_language" = 'en' AND "title_en" IS NOT NULL AND "author_en" IS NOT NULL)
);
ALTER TABLE "work" ADD CONSTRAINT "work_link_https" CHECK ("link" IS NULL OR "link" LIKE 'https://%');
ALTER TABLE "work" ADD CONSTRAINT "work_cover_hue" CHECK ("cover_hue" IN (210, 140, 32, 260, 10, 300));

ALTER TABLE "review" ADD CONSTRAINT "review_visible_needs_permission" CHECK (NOT "is_visible" OR "has_permission");
ALTER TABLE "review" ADD CONSTRAINT "review_pinned_is_visible" CHECK (NOT "is_pinned" OR "is_visible");
ALTER TABLE "review" ADD CONSTRAINT "review_has_name" CHECK ("reviewer_name_ar" IS NOT NULL OR "reviewer_name_en" IS NOT NULL);
ALTER TABLE "review" ADD CONSTRAINT "review_has_quote" CHECK ("quote_ar" IS NOT NULL OR "quote_en" IS NOT NULL);
-- At most one pinned review.
CREATE UNIQUE INDEX "review_single_pinned" ON "review" ("is_pinned") WHERE "is_pinned";

ALTER TABLE "proofreading_request" ADD CONSTRAINT "proofreading_request_kinds_not_empty" CHECK (cardinality("kinds") >= 1);
