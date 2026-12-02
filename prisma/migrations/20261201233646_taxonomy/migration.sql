-- CreateEnum
CREATE TYPE "tag_kind" AS ENUM ('person', 'organisation', 'place', 'topic');

-- CreateTable
CREATE TABLE "section" (
    "id" UUID NOT NULL,
    "slug" TEXT NOT NULL,
    "name_ar" TEXT NOT NULL,
    "name_en" TEXT NOT NULL,
    "name_ar_key" TEXT NOT NULL,
    "name_en_key" TEXT NOT NULL,
    "description_ar" TEXT,
    "description_en" TEXT,
    "menu_position" INTEGER NOT NULL,
    "deleted_at" TIMESTAMPTZ,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "section_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "tag" (
    "id" UUID NOT NULL,
    "slug" TEXT NOT NULL,
    "kind" "tag_kind" NOT NULL DEFAULT 'topic',
    "name_ar" TEXT NOT NULL,
    "name_en" TEXT NOT NULL,
    "name_ar_key" TEXT NOT NULL,
    "name_en_key" TEXT NOT NULL,
    "search_text" TEXT NOT NULL,
    "wikidata_id" TEXT,
    "merged_into_id" UUID,
    "merged_at" TIMESTAMPTZ,
    "deleted_at" TIMESTAMPTZ,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "tag_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "section_slug_key" ON "section"("slug");

-- CreateIndex
CREATE UNIQUE INDEX "tag_slug_key" ON "tag"("slug");

-- CreateIndex
CREATE INDEX "tag_merged_into_id_idx" ON "tag"("merged_into_id");

-- AddForeignKey
ALTER TABLE "tag" ADD CONSTRAINT "tag_merged_into_id_fkey" FOREIGN KEY ("merged_into_id") REFERENCES "tag"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- Spec 04 §6: English slugs only (lowercase Latin, digits, single hyphens), 2 to 80 characters.
ALTER TABLE "section" ADD CONSTRAINT "section_slug_check"
  CHECK ("slug" ~ '^[a-z0-9]+(-[a-z0-9]+)*$' AND char_length("slug") BETWEEN 2 AND 80);
ALTER TABLE "tag" ADD CONSTRAINT "tag_slug_check"
  CHECK ("slug" ~ '^[a-z0-9]+(-[a-z0-9]+)*$' AND char_length("slug") BETWEEN 2 AND 80);

-- Spec 04 §3: text lengths.
ALTER TABLE "section" ADD CONSTRAINT "section_text_length_check" CHECK (
  char_length("name_ar") BETWEEN 2 AND 40 AND char_length("name_en") BETWEEN 2 AND 40
  AND (char_length("description_ar") <= 300 OR "description_ar" IS NULL)
  AND (char_length("description_en") <= 300 OR "description_en" IS NULL));
ALTER TABLE "tag" ADD CONSTRAINT "tag_text_length_check" CHECK (
  char_length("name_ar") BETWEEN 2 AND 60 AND char_length("name_en") BETWEEN 2 AND 60);

-- Spec 04 §3.4: Wikidata ids look like Q1234; a tag can't be merged into itself.
ALTER TABLE "tag" ADD CONSTRAINT "tag_wikidata_id_check" CHECK ("wikidata_id" ~ '^Q[1-9][0-9]{0,9}$');
ALTER TABLE "tag" ADD CONSTRAINT "tag_not_merged_into_itself_check" CHECK ("merged_into_id" <> "id");

-- Spec 04 §3.2: names are unique (after normalisation) among live rows only; slugs over all rows (above).
CREATE UNIQUE INDEX "section_live_name_ar_key" ON "section" ("name_ar_key") WHERE "deleted_at" IS NULL;
CREATE UNIQUE INDEX "section_live_name_en_key" ON "section" ("name_en_key") WHERE "deleted_at" IS NULL;
CREATE INDEX "section_live_menu_position_idx" ON "section" ("menu_position") WHERE "deleted_at" IS NULL;
CREATE UNIQUE INDEX "tag_live_name_ar_key" ON "tag" ("name_ar_key") WHERE "deleted_at" IS NULL AND "merged_into_id" IS NULL;
CREATE UNIQUE INDEX "tag_live_name_en_key" ON "tag" ("name_en_key") WHERE "deleted_at" IS NULL AND "merged_into_id" IS NULL;

-- Spec 04 §2.7: tag suggestions by word start and similarity.
CREATE EXTENSION IF NOT EXISTS pg_trgm;
CREATE INDEX "tag_search_text_trgm_idx" ON "tag" USING GIN ("search_text" gin_trgm_ops);
