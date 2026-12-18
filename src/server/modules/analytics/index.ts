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
