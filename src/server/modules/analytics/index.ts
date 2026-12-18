// Public surface of the analytics module (spec 11). Importing it also registers its routes in the OpenAPI document.
import "./http/analytics.openapi";

export { ArticleViewsFromCounter, ListMostRead, RecordArticleView } from "./application/article-views.use-cases";
export { DecideCrawlerAccess, RecordCrawlerVisit, type CrawlerDecision } from "./application/crawler-access.use-cases";
export { PurgeAnalyticsData, RefreshCrawlerIpRanges } from "./application/analytics-jobs.use-cases";
export type { AiCrawlerPolicySource, PublishedArticles } from "./application/ports/analytics-ports";
export type { CrawlerPolicyView } from "./domain/crawler-visit";
export { createRecordArticleViewHandler } from "./http/public-views.routes";
export { FetchCrawlerIpRanges } from "./infrastructure/fetch-crawler-ip-ranges";
export { PrismaArticleViewCounter, PrismaCrawlerVisits, PrismaReportCache } from "./infrastructure/prisma-analytics-repositories";

// Spec 11 phase 1 screens: reports, follower counts, CSV export.
export { CachedGoogleRead } from "./application/cached-google-read";
export { GetArticleReport, GetCompare, GetContentTable, GetReaderActions } from "./application/content.use-cases";
export { ExportReportCsv, type ReportUseCases } from "./application/export-csv.use-case";
export { DeleteFollowerCount, GetFollowerCount, ListFollowerCounts, SaveFollowerCounts, UpdateFollowerCount } from "./application/followers.use-cases";
export { GetAnalyticsHomeCard, GetOverview } from "./application/overview.use-cases";
export { GetBriefReport, GetPublishingActivity } from "./application/publishing.use-cases";
export { GetAiTraffic, GetCrawlerActivity, GetRealtime, GetSearchReport } from "./application/search-realtime-ai.use-cases";
export { GetAudience, GetSources, GetTraffic } from "./application/traffic-audience.use-cases";
export type { ReportDeps } from "./application/report-kit";
export type { AiReferrers, GoogleAccess } from "./application/ports/report-ports";
export {
  createArticleReportHandler,
  createContentReportHandler,
  createDeleteFollowerHandler,
  createGetFollowerHandler,
  createExportCsvHandler,
  createHomeCardHandler,
  createListFollowersHandler,
  createRealtimeHandler,
  createReportHandler,
  createSaveFollowersHandler,
  createUpdateFollowerHandler,
} from "./http/analytics-reports.routes";
export { FetchGa4Reports, FetchSearchConsoleReports } from "./infrastructure/fetch-google-reports";
export { PrismaAnalyticsContent, PrismaCrawlerReports, PrismaFollowerCounts } from "./infrastructure/prisma-report-repositories";
