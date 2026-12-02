-- DropIndex
DROP INDEX "tag_search_text_trgm_idx";

-- CreateTable
CREATE TABLE "redirect" (
    "id" UUID NOT NULL,
    "from_path" TEXT NOT NULL,
    "to_path" TEXT NOT NULL,
    "is_automatic" BOOLEAN NOT NULL DEFAULT false,
    "created_by" UUID,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "redirect_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "redirect_from_path_key" ON "redirect"("from_path");

-- CreateIndex
CREATE INDEX "redirect_to_path_idx" ON "redirect"("to_path");

-- AddForeignKey
ALTER TABLE "redirect" ADD CONSTRAINT "redirect_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "app_user"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- ERD Area 8: a redirect never points at itself (loops through longer chains are prevented by AddSlugRedirect).
ALTER TABLE "redirect" ADD CONSTRAINT "redirect_not_to_itself_check" CHECK ("from_path" <> "to_path");
