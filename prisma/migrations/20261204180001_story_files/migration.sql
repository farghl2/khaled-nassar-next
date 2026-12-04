-- CreateEnum
CREATE TYPE "story_file_status" AS ENUM ('draft', 'active', 'closed');

-- CreateTable
CREATE TABLE "story_file" (
    "id" UUID NOT NULL,
    "slug" TEXT,
    "name_ar" TEXT,
    "name_en" TEXT,
    "description_ar" TEXT,
    "description_en" TEXT,
    "where_things_stand_ar" TEXT,
    "where_things_stand_en" TEXT,
    "where_updated_at" TIMESTAMPTZ,
    "image_id" UUID,
    "status" "story_file_status" NOT NULL DEFAULT 'draft',
    "activated_at" TIMESTAMPTZ,
    "closed_at" TIMESTAMPTZ,
    "refresh_failed_at" TIMESTAMPTZ,
    "created_by" UUID NOT NULL,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "story_file_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "timeline_event" (
    "id" UUID NOT NULL,
    "story_file_id" UUID NOT NULL,
    "article_id" UUID,
    "event_date" DATE,
    "text_ar" TEXT,
    "text_en" TEXT,
    "source_ar" TEXT,
    "source_en" TEXT,
    "source_url" TEXT,
    "is_key" BOOLEAN NOT NULL DEFAULT false,
    "is_hidden" BOOLEAN NOT NULL DEFAULT false,
    "position" INTEGER NOT NULL,
    "created_by" UUID NOT NULL,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "timeline_event_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "key_question" (
    "id" UUID NOT NULL,
    "story_file_id" UUID NOT NULL,
    "question_ar" TEXT,
    "answer_ar" TEXT,
    "question_en" TEXT,
    "answer_en" TEXT,
    "supporting_article_id" UUID NOT NULL,
    "position" INTEGER NOT NULL,
    "answer_updated_at" TIMESTAMPTZ NOT NULL,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "key_question_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "story_file_slug_key" ON "story_file"("slug");

-- CreateIndex
CREATE INDEX "story_file_status_idx" ON "story_file"("status");

-- CreateIndex
CREATE INDEX "timeline_event_story_file_id_event_date_position_idx" ON "timeline_event"("story_file_id", "event_date" DESC, "position");

-- CreateIndex
CREATE INDEX "timeline_event_article_id_idx" ON "timeline_event"("article_id");

-- CreateIndex
CREATE UNIQUE INDEX "timeline_event_story_file_id_article_id_key" ON "timeline_event"("story_file_id", "article_id");

-- CreateIndex
CREATE INDEX "key_question_supporting_article_id_idx" ON "key_question"("supporting_article_id");

-- CreateIndex
CREATE UNIQUE INDEX "key_question_story_file_id_position_key" ON "key_question"("story_file_id", "position");

-- AddForeignKey
ALTER TABLE "story_file" ADD CONSTRAINT "story_file_image_id_fkey" FOREIGN KEY ("image_id") REFERENCES "media"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "story_file" ADD CONSTRAINT "story_file_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "app_user"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "timeline_event" ADD CONSTRAINT "timeline_event_story_file_id_fkey" FOREIGN KEY ("story_file_id") REFERENCES "story_file"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "timeline_event" ADD CONSTRAINT "timeline_event_article_id_fkey" FOREIGN KEY ("article_id") REFERENCES "article"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "timeline_event" ADD CONSTRAINT "timeline_event_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "app_user"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "key_question" ADD CONSTRAINT "key_question_story_file_id_fkey" FOREIGN KEY ("story_file_id") REFERENCES "story_file"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "key_question" ADD CONSTRAINT "key_question_supporting_article_id_fkey" FOREIGN KEY ("supporting_article_id") REFERENCES "article"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- Rules Prisma can't express (spec 05 §6).
ALTER TABLE "story_file" ADD CONSTRAINT "story_file_slug_check"
  CHECK ("slug" ~ '^[a-z0-9]+(-[a-z0-9]+)*$' AND char_length("slug") BETWEEN 2 AND 80);
ALTER TABLE "story_file" ADD CONSTRAINT "story_file_has_a_name_check" CHECK (num_nonnulls("name_ar", "name_en") >= 1);
ALTER TABLE "story_file" ADD CONSTRAINT "story_file_public_needs_slug_check" CHECK ("status" = 'draft' OR "slug" IS NOT NULL);
ALTER TABLE "story_file" ADD CONSTRAINT "story_file_public_needs_image_check" CHECK ("status" = 'draft' OR "image_id" IS NOT NULL);
ALTER TABLE "story_file" ADD CONSTRAINT "story_file_public_was_activated_check" CHECK ("status" = 'draft' OR "activated_at" IS NOT NULL);
ALTER TABLE "story_file" ADD CONSTRAINT "story_file_closed_date_check" CHECK (("status" = 'closed') = ("closed_at" IS NOT NULL));
ALTER TABLE "story_file" ADD CONSTRAINT "story_file_text_length_check" CHECK (
  char_length("name_ar") BETWEEN 2 AND 80 AND char_length("name_en") BETWEEN 2 AND 80
  AND char_length("description_ar") <= 300 AND char_length("description_en") <= 300
  AND char_length("where_things_stand_ar") <= 600 AND char_length("where_things_stand_en") <= 600
);

ALTER TABLE "timeline_event" ADD CONSTRAINT "timeline_event_kind_check" CHECK (
  ("article_id" IS NULL AND "event_date" IS NOT NULL AND num_nonnulls("text_ar", "text_en") >= 1)
  OR ("article_id" IS NOT NULL AND "event_date" IS NULL AND "source_ar" IS NULL AND "source_en" IS NULL AND "source_url" IS NULL)
);
ALTER TABLE "timeline_event" ADD CONSTRAINT "timeline_event_source_url_check" CHECK ("source_url" ~ '^https://');
ALTER TABLE "timeline_event" ADD CONSTRAINT "timeline_event_text_length_check" CHECK (
  char_length("text_ar") <= 200 AND char_length("text_en") <= 200
  AND char_length("source_ar") <= 120 AND char_length("source_en") <= 120
);

ALTER TABLE "key_question" ADD CONSTRAINT "key_question_pairs_check" CHECK (
  ("question_ar" IS NULL) = ("answer_ar" IS NULL) AND ("question_en" IS NULL) = ("answer_en" IS NULL)
  AND num_nonnulls("question_ar", "question_en") >= 1
);
ALTER TABLE "key_question" ADD CONSTRAINT "key_question_text_length_check" CHECK (
  char_length("question_ar") BETWEEN 5 AND 160 AND char_length("question_en") BETWEEN 5 AND 160
  AND char_length("answer_ar") BETWEEN 20 AND 400 AND char_length("answer_en") BETWEEN 20 AND 400
);
