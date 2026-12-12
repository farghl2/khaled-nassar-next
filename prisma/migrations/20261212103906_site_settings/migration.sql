-- CreateEnum
CREATE TYPE "page_kind" AS ENUM ('editorial', 'corrections', 'privacy', 'contact', 'advertise', 'credits', 'custom');

-- CreateEnum
CREATE TYPE "page_status" AS ENUM ('draft', 'published', 'unpublished');

-- CreateEnum
CREATE TYPE "page_revision_action" AS ENUM ('published', 'unpublished', 'restored');

-- CreateTable
CREATE TABLE "site_setting" (
    "key" TEXT NOT NULL,
    "value" JSONB NOT NULL,
    "version" INTEGER NOT NULL DEFAULT 1,
    "updated_by" UUID,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "site_setting_pkey" PRIMARY KEY ("key")
);

-- CreateTable
CREATE TABLE "setting_change" (
    "id" UUID NOT NULL,
    "setting_key" TEXT NOT NULL,
    "changed_paths" TEXT[],
    "before" JSONB NOT NULL,
    "after" JSONB NOT NULL,
    "version" INTEGER NOT NULL,
    "restored_from_id" UUID,
    "changed_by" UUID NOT NULL,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "setting_change_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "site_secret" (
    "key" TEXT NOT NULL,
    "ciphertext" BYTEA NOT NULL,
    "public_info" JSONB NOT NULL,
    "updated_by" UUID,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "site_secret_pkey" PRIMARY KEY ("key")
);

-- CreateTable
CREATE TABLE "site_status" (
    "key" TEXT NOT NULL,
    "value" JSONB NOT NULL,
    "updated_at" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "site_status_pkey" PRIMARY KEY ("key")
);

-- CreateTable
CREATE TABLE "page" (
    "id" UUID NOT NULL,
    "kind" "page_kind" NOT NULL,
    "slug" TEXT NOT NULL,
    "is_required" BOOLEAN NOT NULL DEFAULT false,
    "status" "page_status" NOT NULL DEFAULT 'draft',
    "title_ar" TEXT NOT NULL DEFAULT '',
    "title_en" TEXT NOT NULL DEFAULT '',
    "body_ar" JSONB NOT NULL DEFAULT '[]',
    "body_en" JSONB NOT NULL DEFAULT '[]',
    "published" JSONB,
    "published_at" TIMESTAMPTZ,
    "content_updated_at" TIMESTAMPTZ,
    "deleted_at" TIMESTAMPTZ,
    "created_by" UUID,
    "updated_by" UUID,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "page_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "page_revision" (
    "id" UUID NOT NULL,
    "page_id" UUID NOT NULL,
    "action" "page_revision_action" NOT NULL,
    "snapshot" JSONB NOT NULL,
    "created_by" UUID NOT NULL,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "page_revision_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "home_pin" (
    "language" "language" NOT NULL,
    "article_id" UUID NOT NULL,
    "pinned_until" TIMESTAMPTZ,
    "pinned_by" UUID,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "home_pin_pkey" PRIMARY KEY ("language")
);

-- CreateIndex
CREATE INDEX "setting_change_setting_key_created_at_idx" ON "setting_change"("setting_key", "created_at" DESC);

-- CreateIndex
CREATE INDEX "setting_change_created_at_idx" ON "setting_change"("created_at" DESC);

-- CreateIndex
CREATE UNIQUE INDEX "page_slug_key" ON "page"("slug");

-- CreateIndex
CREATE INDEX "page_revision_page_id_created_at_idx" ON "page_revision"("page_id", "created_at" DESC);

-- AddForeignKey
ALTER TABLE "site_setting" ADD CONSTRAINT "site_setting_updated_by_fkey" FOREIGN KEY ("updated_by") REFERENCES "app_user"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "setting_change" ADD CONSTRAINT "setting_change_setting_key_fkey" FOREIGN KEY ("setting_key") REFERENCES "site_setting"("key") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "setting_change" ADD CONSTRAINT "setting_change_restored_from_id_fkey" FOREIGN KEY ("restored_from_id") REFERENCES "setting_change"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "setting_change" ADD CONSTRAINT "setting_change_changed_by_fkey" FOREIGN KEY ("changed_by") REFERENCES "app_user"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "site_secret" ADD CONSTRAINT "site_secret_updated_by_fkey" FOREIGN KEY ("updated_by") REFERENCES "app_user"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "page" ADD CONSTRAINT "page_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "app_user"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "page" ADD CONSTRAINT "page_updated_by_fkey" FOREIGN KEY ("updated_by") REFERENCES "app_user"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "page_revision" ADD CONSTRAINT "page_revision_page_id_fkey" FOREIGN KEY ("page_id") REFERENCES "page"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "page_revision" ADD CONSTRAINT "page_revision_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "app_user"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "home_pin" ADD CONSTRAINT "home_pin_article_id_fkey" FOREIGN KEY ("article_id") REFERENCES "article"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "home_pin" ADD CONSTRAINT "home_pin_pinned_by_fkey" FOREIGN KEY ("pinned_by") REFERENCES "app_user"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- Built-in page kinds exist at most once among live pages (spec 08 §3.3).
CREATE UNIQUE INDEX "page_kind_builtin_key" ON "page"("kind") WHERE "kind" <> 'custom' AND "deleted_at" IS NULL;

-- Page slugs follow the URL slug convention.
ALTER TABLE "page" ADD CONSTRAINT "page_slug_check"
  CHECK ("slug" ~ '^[a-z0-9]+(-[a-z0-9]+)*$' AND char_length("slug") BETWEEN 2 AND 80);

-- Versions start at 1 and only go up.
ALTER TABLE "site_setting" ADD CONSTRAINT "site_setting_version_check" CHECK ("version" >= 1);
