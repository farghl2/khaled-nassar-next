-- CreateTable
CREATE TABLE "article_story_file" (
    "article_id" UUID NOT NULL,
    "story_file_id" UUID NOT NULL,
    "position" INTEGER NOT NULL,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "article_story_file_pkey" PRIMARY KEY ("article_id","story_file_id")
);

-- CreateIndex
CREATE INDEX "article_story_file_story_file_id_idx" ON "article_story_file"("story_file_id");

-- CreateIndex
CREATE UNIQUE INDEX "article_story_file_article_id_position_key" ON "article_story_file"("article_id", "position");

-- AddForeignKey
ALTER TABLE "article_story_file" ADD CONSTRAINT "article_story_file_article_id_fkey" FOREIGN KEY ("article_id") REFERENCES "article"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "article_story_file" ADD CONSTRAINT "article_story_file_story_file_id_fkey" FOREIGN KEY ("story_file_id") REFERENCES "story_file"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- At most 3 story files per article (spec 05 §2.1).
ALTER TABLE "article_story_file" ADD CONSTRAINT "article_story_file_position_check" CHECK ("position" BETWEEN 1 AND 3);
