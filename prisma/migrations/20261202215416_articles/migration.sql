-- CreateEnum
CREATE TYPE "article_type" AS ENUM ('news', 'breaking', 'analysis', 'opinion', 'interview', 'report', 'investigation', 'explainer');

-- CreateEnum
CREATE TYPE "article_layout" AS ENUM ('standard', 'long_read');

-- CreateEnum
CREATE TYPE "translation_status" AS ENUM ('draft', 'ready_for_review', 'rejected', 'scheduled', 'published', 'unpublished');

-- CreateEnum
CREATE TYPE "change_kind" AS ENUM ('draft', 'first_publish', 'minor', 'update', 'correction');

-- DropIndex
DROP INDEX "tag_search_text_trgm_idx";

-- CreateTable
CREATE TABLE "article" (
    "id" UUID NOT NULL,
    "slug" TEXT,
    "original_language" "language" NOT NULL,
    "type" "article_type",
    "section_id" UUID,
    "featured_image_id" UUID,
    "layout" "article_layout" NOT NULL DEFAULT 'standard',
    "is_sponsored" BOOLEAN NOT NULL DEFAULT false,
    "sponsor_name" TEXT,
    "ads_disabled" BOOLEAN NOT NULL DEFAULT false,
    "created_by" UUID NOT NULL,
    "archived_at" TIMESTAMPTZ,
    "client_request_id" UUID,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "article_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "article_author" (
    "article_id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "position" INTEGER NOT NULL DEFAULT 1,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "article_author_pkey" PRIMARY KEY ("article_id","user_id")
);

-- CreateTable
CREATE TABLE "article_tag" (
    "article_id" UUID NOT NULL,
    "tag_id" UUID NOT NULL,
    "position" INTEGER NOT NULL DEFAULT 1,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "article_tag_pkey" PRIMARY KEY ("article_id","tag_id")
);

-- CreateTable
CREATE TABLE "article_translation" (
    "id" UUID NOT NULL,
    "article_id" UUID NOT NULL,
    "language" "language" NOT NULL,
    "status" "translation_status" NOT NULL DEFAULT 'draft',
    "title" TEXT NOT NULL DEFAULT '',
    "subheadline" TEXT,
    "what_happened" JSONB NOT NULL DEFAULT '[]',
    "body" JSONB NOT NULL DEFAULT '[]',
    "meta_title" TEXT,
    "meta_description" TEXT,
    "card_line" TEXT,
    "reading_minutes" INTEGER NOT NULL DEFAULT 1,
    "word_count" INTEGER NOT NULL DEFAULT 0,
    "audio_media_id" UUID,
    "working_version" INTEGER NOT NULL DEFAULT 0,
    "has_unpublished_changes" BOOLEAN NOT NULL DEFAULT false,
    "published_revision_id" UUID,
    "scheduled_revision_id" UUID,
    "scheduled_at" TIMESTAMPTZ,
    "first_published_at" TIMESTAMPTZ,
    "visible_updated_at" TIMESTAMPTZ,
    "unpublished_at" TIMESTAMPTZ,
    "submitted_by" UUID,
    "reviewed_by" UUID,
    "rejection_reason" TEXT,
    "original_changed_at" TIMESTAMPTZ,
    "lock_user_id" UUID,
    "lock_user_name" TEXT,
    "lock_token" TEXT,
    "locked_until" TIMESTAMPTZ,
    "refresh_failed_at" TIMESTAMPTZ,
    "created_by" UUID NOT NULL,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "article_translation_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "article_source" (
    "id" UUID NOT NULL,
    "article_translation_id" UUID NOT NULL,
    "position" INTEGER NOT NULL,
    "description" TEXT NOT NULL,
    "url" TEXT,

    CONSTRAINT "article_source_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "article_revision" (
    "id" UUID NOT NULL,
    "article_translation_id" UUID NOT NULL,
    "version" INTEGER NOT NULL,
    "change_kind" "change_kind" NOT NULL,
    "snapshot" JSONB NOT NULL,
    "note" TEXT,
    "restored_from_id" UUID,
    "risky_confirmed" BOOLEAN NOT NULL DEFAULT false,
    "created_by" UUID NOT NULL,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "article_revision_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "correction" (
    "id" UUID NOT NULL,
    "article_translation_id" UUID NOT NULL,
    "revision_id" UUID NOT NULL,
    "description" TEXT NOT NULL,
    "corrected_at" TIMESTAMPTZ NOT NULL,
    "created_by" UUID NOT NULL,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "correction_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "checklist_question" (
    "id" UUID NOT NULL,
    "text_ar" TEXT NOT NULL,
    "text_en" TEXT NOT NULL,
    "risky_answer" TEXT,
    "in_breaking_checklist" BOOLEAN NOT NULL DEFAULT false,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "position" INTEGER NOT NULL,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "checklist_question_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "checklist_answer" (
    "revision_id" UUID NOT NULL,
    "question_id" UUID NOT NULL,
    "answer" BOOLEAN NOT NULL,
    "question_text_ar" TEXT NOT NULL,
    "question_text_en" TEXT NOT NULL,

    CONSTRAINT "checklist_answer_pkey" PRIMARY KEY ("revision_id","question_id")
);

-- CreateTable
CREATE TABLE "preview_link" (
    "id" UUID NOT NULL,
    "article_translation_id" UUID NOT NULL,
    "token_hash" TEXT NOT NULL,
    "expires_at" TIMESTAMPTZ NOT NULL,
    "created_by" UUID NOT NULL,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "preview_link_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "article_slug_key" ON "article"("slug");

-- CreateIndex
CREATE UNIQUE INDEX "article_client_request_id_key" ON "article"("client_request_id");

-- CreateIndex
CREATE INDEX "article_section_id_idx" ON "article"("section_id");

-- CreateIndex
CREATE INDEX "article_tag_tag_id_idx" ON "article_tag"("tag_id");

-- CreateIndex
CREATE UNIQUE INDEX "article_translation_published_revision_id_key" ON "article_translation"("published_revision_id");

-- CreateIndex
CREATE UNIQUE INDEX "article_translation_scheduled_revision_id_key" ON "article_translation"("scheduled_revision_id");

-- CreateIndex
CREATE INDEX "article_translation_language_status_first_published_at_idx" ON "article_translation"("language", "status", "first_published_at" DESC);

-- CreateIndex
CREATE UNIQUE INDEX "article_translation_article_id_language_key" ON "article_translation"("article_id", "language");

-- CreateIndex
CREATE UNIQUE INDEX "article_source_article_translation_id_position_key" ON "article_source"("article_translation_id", "position");

-- CreateIndex
CREATE UNIQUE INDEX "article_revision_article_translation_id_version_key" ON "article_revision"("article_translation_id", "version");

-- CreateIndex
CREATE UNIQUE INDEX "correction_revision_id_key" ON "correction"("revision_id");

-- CreateIndex
CREATE INDEX "correction_article_translation_id_idx" ON "correction"("article_translation_id");

-- CreateIndex
CREATE UNIQUE INDEX "preview_link_token_hash_key" ON "preview_link"("token_hash");

-- CreateIndex
CREATE INDEX "preview_link_expires_at_idx" ON "preview_link"("expires_at");

-- AddForeignKey
ALTER TABLE "article" ADD CONSTRAINT "article_section_id_fkey" FOREIGN KEY ("section_id") REFERENCES "section"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "article" ADD CONSTRAINT "article_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "app_user"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "article_author" ADD CONSTRAINT "article_author_article_id_fkey" FOREIGN KEY ("article_id") REFERENCES "article"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "article_author" ADD CONSTRAINT "article_author_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "app_user"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "article_tag" ADD CONSTRAINT "article_tag_article_id_fkey" FOREIGN KEY ("article_id") REFERENCES "article"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "article_tag" ADD CONSTRAINT "article_tag_tag_id_fkey" FOREIGN KEY ("tag_id") REFERENCES "tag"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "article_translation" ADD CONSTRAINT "article_translation_article_id_fkey" FOREIGN KEY ("article_id") REFERENCES "article"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "article_translation" ADD CONSTRAINT "article_translation_published_revision_id_fkey" FOREIGN KEY ("published_revision_id") REFERENCES "article_revision"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "article_translation" ADD CONSTRAINT "article_translation_scheduled_revision_id_fkey" FOREIGN KEY ("scheduled_revision_id") REFERENCES "article_revision"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "article_source" ADD CONSTRAINT "article_source_article_translation_id_fkey" FOREIGN KEY ("article_translation_id") REFERENCES "article_translation"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "article_revision" ADD CONSTRAINT "article_revision_article_translation_id_fkey" FOREIGN KEY ("article_translation_id") REFERENCES "article_translation"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "article_revision" ADD CONSTRAINT "article_revision_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "app_user"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "correction" ADD CONSTRAINT "correction_article_translation_id_fkey" FOREIGN KEY ("article_translation_id") REFERENCES "article_translation"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "correction" ADD CONSTRAINT "correction_revision_id_fkey" FOREIGN KEY ("revision_id") REFERENCES "article_revision"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "correction" ADD CONSTRAINT "correction_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "app_user"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "checklist_answer" ADD CONSTRAINT "checklist_answer_revision_id_fkey" FOREIGN KEY ("revision_id") REFERENCES "article_revision"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "checklist_answer" ADD CONSTRAINT "checklist_answer_question_id_fkey" FOREIGN KEY ("question_id") REFERENCES "checklist_question"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "preview_link" ADD CONSTRAINT "preview_link_article_translation_id_fkey" FOREIGN KEY ("article_translation_id") REFERENCES "article_translation"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Spec 03 §6: English slugs only, as the shared vocabulary (2 to 80 characters).
ALTER TABLE "article" ADD CONSTRAINT "article_slug_check"
  CHECK ("slug" ~ '^[a-z0-9]+(-[a-z0-9]+)*$' AND char_length("slug") BETWEEN 2 AND 80);
ALTER TABLE "article" ADD CONSTRAINT "article_sponsor_check" CHECK (NOT "is_sponsored" OR "sponsor_name" IS NOT NULL);

-- Spec 03 §6: a status always has what it needs.
ALTER TABLE "article_translation" ADD CONSTRAINT "article_translation_scheduled_check"
  CHECK ("status" <> 'scheduled' OR ("scheduled_at" IS NOT NULL AND "scheduled_revision_id" IS NOT NULL));
ALTER TABLE "article_translation" ADD CONSTRAINT "article_translation_published_check"
  CHECK ("status" <> 'published' OR "published_revision_id" IS NOT NULL);
ALTER TABLE "article_translation" ADD CONSTRAINT "article_translation_rejected_check"
  CHECK ("status" <> 'rejected' OR "rejection_reason" IS NOT NULL);
ALTER TABLE "checklist_question" ADD CONSTRAINT "checklist_question_risky_answer_check"
  CHECK ("risky_answer" IS NULL OR "risky_answer" IN ('yes', 'no'));

-- The publish-due job reads only scheduled rows (spec 03 §7).
CREATE INDEX "article_translation_due_idx" ON "article_translation" ("scheduled_at") WHERE "status" = 'scheduled';

-- Dashboard search by headline (A-ART-10). pg_trgm is created by the taxonomy migration.
CREATE EXTENSION IF NOT EXISTS pg_trgm;
CREATE INDEX "article_translation_title_trgm_idx" ON "article_translation" USING GIN (lower("title") gin_trgm_ops);

-- A correction is never deleted, only reworded (A-ART-05).
CREATE FUNCTION "correction_refuse_delete"() RETURNS trigger AS $$
BEGIN
  RAISE EXCEPTION 'corrections are never deleted';
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER "correction_no_delete"
  BEFORE DELETE ON "correction"
  FOR EACH ROW EXECUTE FUNCTION "correction_refuse_delete"();

CREATE TRIGGER "correction_no_truncate"
  BEFORE TRUNCATE ON "correction"
  FOR EACH STATEMENT EXECUTE FUNCTION "correction_refuse_delete"();

-- The six questions of A-ART-06, in the prototype's wording (spec 03 §3.7). Seeded once, here;
-- the owner edits them later from the checklist page.
INSERT INTO "checklist_question" ("id", "text_ar", "text_en", "risky_answer", "in_breaking_checklist", "is_active", "position", "updated_at") VALUES
  ('019ae0a0-0000-7000-8000-000000000001', 'هل فيه تصريح منسوب لسمو الأمير؟', 'Does it attribute a statement to His Highness the Amir?', 'yes', true, true, 1, now()),
  ('019ae0a0-0000-7000-8000-000000000002', 'هل فيه مراسلات رسمية قبل إعلانها؟', 'Does it contain official communications before their release?', 'yes', false, true, 2, now()),
  ('019ae0a0-0000-7000-8000-000000000003', 'المعلومة من مصدرين أو مصدر رسمي؟', 'Is the information from two sources or an official source?', 'no', true, true, 3, now()),
  ('019ae0a0-0000-7000-8000-000000000004', 'ممكن يُفهم كتحريض طائفي أو قبلي؟', 'Could anything read as sectarian or tribal incitement?', 'yes', false, true, 4, now()),
  ('019ae0a0-0000-7000-8000-000000000005', 'فيه اتهام لشخص بالاسم؟', 'Does it accuse a named person?', 'yes', true, true, 5, now()),
  ('019ae0a0-0000-7000-8000-000000000006', 'محتوى ممول؟', 'Is it sponsored?', NULL, false, true, 6, now());
