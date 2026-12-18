-- Spec 09 phase 1 (readers and search): contact messages (ERD Area 6 with the changes in spec 09 §6),
-- the search index and its sync state (ADR 010, spec 09 §2.2, §2.12) and search_query (ERD Area 10).
-- pg_trgm comes from the taxonomy migration; IF NOT EXISTS keeps this migration safe on its own.
CREATE EXTENSION IF NOT EXISTS pg_trgm;

-- CreateEnum
CREATE TYPE "message_type" AS ENUM ('general', 'tip', 'data_deletion');

-- CreateEnum
CREATE TYPE "inbox_status" AS ENUM ('unread', 'read', 'archived');

-- CreateEnum
CREATE TYPE "contact_kind" AS ENUM ('email', 'phone', 'other');

-- CreateEnum
CREATE TYPE "search_kind" AS ENUM ('article', 'story_file', 'brief');

-- CreateTable
CREATE TABLE "contact_message" (
    "id" UUID NOT NULL,
    "type" "message_type" NOT NULL,
    "name" TEXT NOT NULL,
    "contact" TEXT NOT NULL,
    "contact_kind" "contact_kind" NOT NULL,
    "message" TEXT NOT NULL,
    "language" "language" NOT NULL,
    "status" "inbox_status" NOT NULL DEFAULT 'unread',
    "is_suspected_spam" BOOLEAN NOT NULL DEFAULT false,
    "replied_at" TIMESTAMPTZ,
    "status_changed_at" TIMESTAMPTZ NOT NULL,
    "search_text" TEXT NOT NULL,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "contact_message_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "search_document" (
    "id" UUID NOT NULL,
    "kind" "search_kind" NOT NULL,
    "source_id" UUID NOT NULL,
    "language" "language" NOT NULL,
    "title" TEXT NOT NULL,
    "summary" TEXT NOT NULL DEFAULT '',
    "section_id" UUID,
    "article_type" "article_type",
    "tag_names" TEXT NOT NULL DEFAULT '',
    "published_at" TIMESTAMPTZ NOT NULL,
    "path" TEXT NOT NULL,
    "image_media_id" UUID,
    "normalized_title" TEXT NOT NULL,
    "document" tsvector,
    "normalizer_version" INTEGER NOT NULL,
    "source_updated_at" TIMESTAMPTZ NOT NULL,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "search_document_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "search_sync_state" (
    "source" "search_kind" NOT NULL,
    "watermark" TIMESTAMPTZ NOT NULL,
    "last_run_at" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "search_sync_state_pkey" PRIMARY KEY ("source")
);

-- CreateTable
CREATE TABLE "search_query" (
    "id" UUID NOT NULL,
    "term" TEXT NOT NULL,
    "language" "language" NOT NULL,
    "results_count" INTEGER NOT NULL,
    "searched_at" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "search_query_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "contact_message_is_suspected_spam_status_created_at_idx" ON "contact_message"("is_suspected_spam", "status", "created_at" DESC);

-- CreateIndex
CREATE INDEX "contact_message_status_changed_at_idx" ON "contact_message"("status_changed_at");

-- CreateIndex
CREATE INDEX "contact_message_contact_idx" ON "contact_message"("contact");

-- CreateIndex
CREATE INDEX "contact_message_search_text_trgm_idx" ON "contact_message" USING GIN ("search_text" gin_trgm_ops);

-- CreateIndex
CREATE INDEX "search_document_document_idx" ON "search_document" USING GIN ("document");

-- CreateIndex
CREATE INDEX "search_document_language_published_at_idx" ON "search_document"("language", "published_at" DESC);

-- CreateIndex
CREATE INDEX "search_document_normalizer_version_idx" ON "search_document"("normalizer_version");

-- CreateIndex
CREATE INDEX "search_document_normalized_title_trgm_idx" ON "search_document" USING GIN ("normalized_title" gin_trgm_ops);

-- CreateIndex
CREATE UNIQUE INDEX "search_document_kind_source_id_language_key" ON "search_document"("kind", "source_id", "language");

-- CreateIndex
CREATE INDEX "search_query_searched_at_idx" ON "search_query"("searched_at");

-- CreateIndex
CREATE INDEX "search_query_language_term_idx" ON "search_query"("language", "term");


-- Checks Prisma can't express (spec 09 §3.1): the same limits the domain enforces.
ALTER TABLE "contact_message" ADD CONSTRAINT "contact_message_text_length_check" CHECK (
  char_length("name") BETWEEN 1 AND 100 AND char_length("contact") BETWEEN 3 AND 200 AND char_length("message") BETWEEN 10 AND 5000
);
ALTER TABLE "search_query" ADD CONSTRAINT "search_query_results_count_check" CHECK ("results_count" >= 0);
