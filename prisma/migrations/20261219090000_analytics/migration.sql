-- Spec 11 (analytics, ERD Area 10): the platform view counter (T-DATA-01), follower counts (A-STATS-12),
-- AI crawler visits (A-STATS-17) and the cache of Google answers (T-GA-03).

-- CreateTable
CREATE TABLE "article_view_daily" (
    "article_id" UUID NOT NULL,
    "language" "language" NOT NULL,
    "day" DATE NOT NULL,
    "views" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "article_view_daily_pkey" PRIMARY KEY ("article_id","language","day"),
    CONSTRAINT "article_view_daily_views_check" CHECK ("views" >= 0)
);

-- CreateTable
CREATE TABLE "follower_count" (
    "id" UUID NOT NULL,
    "platform" TEXT NOT NULL,
    "recorded_on" DATE NOT NULL,
    "followers" INTEGER NOT NULL,
    "recorded_by" UUID,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "follower_count_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "follower_count_platform_check" CHECK ("platform" IN ('whatsapp_ar', 'whatsapp_en', 'x', 'instagram', 'snapchat', 'youtube')),
    CONSTRAINT "follower_count_followers_check" CHECK ("followers" BETWEEN 0 AND 100000000)
);

-- CreateTable
CREATE TABLE "crawler_visit_daily" (
    "bot" TEXT NOT NULL,
    "day" DATE NOT NULL,
    "path" TEXT NOT NULL,
    "verified" BOOLEAN NOT NULL,
    "refused" BOOLEAN NOT NULL,
    "bot_group" TEXT NOT NULL,
    "visits" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "crawler_visit_daily_pkey" PRIMARY KEY ("bot","day","path","verified","refused"),
    CONSTRAINT "crawler_visit_daily_bot_group_check" CHECK ("bot_group" IN ('answer', 'training', 'other'))
);

-- CreateTable
CREATE TABLE "report_cache" (
    "cache_key" TEXT NOT NULL,
    "report" TEXT NOT NULL,
    "payload" JSONB NOT NULL,
    "fetched_at" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "report_cache_pkey" PRIMARY KEY ("cache_key")
);

-- CreateIndex
CREATE INDEX "article_view_daily_language_day_idx" ON "article_view_daily"("language", "day");

-- CreateIndex
CREATE UNIQUE INDEX "follower_count_platform_recorded_on_key" ON "follower_count"("platform", "recorded_on");

-- CreateIndex
CREATE INDEX "crawler_visit_daily_day_idx" ON "crawler_visit_daily"("day");

-- CreateIndex
CREATE INDEX "report_cache_fetched_at_idx" ON "report_cache"("fetched_at");

-- AddForeignKey
ALTER TABLE "article_view_daily" ADD CONSTRAINT "article_view_daily_article_id_fkey" FOREIGN KEY ("article_id") REFERENCES "article"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "follower_count" ADD CONSTRAINT "follower_count_recorded_by_fkey" FOREIGN KEY ("recorded_by") REFERENCES "app_user"("id") ON DELETE SET NULL ON UPDATE CASCADE;
