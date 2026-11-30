-- CreateEnum
CREATE TYPE "media_kind" AS ENUM ('image', 'audio', 'document');

-- CreateEnum
CREATE TYPE "media_bucket" AS ENUM ('public', 'private');

-- CreateEnum
CREATE TYPE "media_status" AS ENUM ('processing', 'ready', 'failed');

-- CreateTable
CREATE TABLE "media" (
    "id" UUID NOT NULL,
    "kind" "media_kind" NOT NULL,
    "bucket" "media_bucket" NOT NULL,
    "status" "media_status" NOT NULL DEFAULT 'processing',
    "original_key" TEXT NOT NULL,
    "processed_key" TEXT,
    "peaks_key" TEXT,
    "original_file_name" TEXT NOT NULL,
    "mime_type" TEXT NOT NULL,
    "bytes" BIGINT NOT NULL,
    "checksum_sha256" TEXT,
    "width" INTEGER,
    "height" INTEGER,
    "dominant_color" TEXT,
    "duration_seconds" INTEGER,
    "pages" INTEGER,
    "alt_ar" TEXT,
    "alt_en" TEXT,
    "caption_ar" TEXT,
    "caption_en" TEXT,
    "credit" TEXT,
    "source_url" TEXT,
    "license" TEXT,
    "processing_error" TEXT,
    "uploaded_by" UUID NOT NULL,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "media_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "media_upload" (
    "id" UUID NOT NULL,
    "kind" "media_kind" NOT NULL,
    "bucket" "media_bucket" NOT NULL,
    "object_key" TEXT NOT NULL,
    "declared_mime_type" TEXT NOT NULL,
    "declared_bytes" BIGINT NOT NULL,
    "expires_at" TIMESTAMPTZ NOT NULL,
    "started_by" UUID NOT NULL,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "media_upload_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "media_usage" (
    "media_id" UUID NOT NULL,
    "owner_type" TEXT NOT NULL,
    "owner_id" UUID NOT NULL,
    "role" TEXT NOT NULL,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "media_usage_pkey" PRIMARY KEY ("media_id","owner_type","owner_id","role")
);

-- CreateIndex
CREATE INDEX "media_created_at_idx" ON "media"("created_at" DESC);

-- CreateIndex
CREATE INDEX "media_kind_status_idx" ON "media"("kind", "status");

-- CreateIndex
CREATE INDEX "media_upload_expires_at_idx" ON "media_upload"("expires_at");

-- CreateIndex
CREATE INDEX "media_usage_owner_type_owner_id_idx" ON "media_usage"("owner_type", "owner_id");

-- AddForeignKey
ALTER TABLE "media" ADD CONSTRAINT "media_uploaded_by_fkey" FOREIGN KEY ("uploaded_by") REFERENCES "app_user"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "media_upload" ADD CONSTRAINT "media_upload_started_by_fkey" FOREIGN KEY ("started_by") REFERENCES "app_user"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "media_usage" ADD CONSTRAINT "media_usage_media_id_fkey" FOREIGN KEY ("media_id") REFERENCES "media"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- Spec 02 §6: public images require a credit
ALTER TABLE "media"
  ADD CONSTRAINT "media_public_image_credit_check"
  CHECK ("bucket" <> 'public' OR "kind" <> 'image' OR "credit" IS NOT NULL);

-- Spec 02 §6: trigram GIN index for library search across file name, alt, and caption
CREATE EXTENSION IF NOT EXISTS pg_trgm;

CREATE INDEX "media_library_search_trgm_idx"
  ON "media"
  USING GIN (
    lower(
      "original_file_name" || ' ' ||
      coalesce("alt_ar", '') || ' ' ||
      coalesce("alt_en", '') || ' ' ||
      coalesce("caption_ar", '') || ' ' ||
      coalesce("caption_en", '')
    ) gin_trgm_ops
  );
