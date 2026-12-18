import { openApiRegistry } from "@/server/platform/openapi/openapi-registry";
import { z } from "zod";
import {
  aiTrafficReportContract,
  analyticsHomeCardContract,
  articleReportContract,
  audienceReportContract,
  briefReportContract,
  compareReportContract,
  contentQueryContract,
  contentReportContract,
  crawlerReportContract,
  followerCountContract,
  followerReportContract,
  overviewReportContract,
  publishingReportContract,
  readerActionsReportContract,
  realtimeQueryContract,
  realtimeReportContract,
  recordArticleViewRequestContract,
  reportQueryContract,
  saveFollowerCountsRequestContract,
  searchReportContract,
  sourcesReportContract,
  trafficReportContract,
  updateFollowerCountRequestContract,
} from "@/shared/contracts/analytics.contract";

openApiRegistry.registerPath({
  method: "post",
  path: "/api/public/views",
  summary: "Count one article view for the platform counter (no session, no cookie, no reader data). Always 204",
  tags: ["public"],
  request: { body: { content: { "application/json": { schema: recordArticleViewRequestContract } } } },
  responses: {
    204: { description: "Received (counted, or skipped for bots, staff and unknown ids)" },
    403: { description: "BAD_ORIGIN" },
    413: { description: "PAYLOAD_TOO_LARGE" },
    415: { description: "UNSUPPORTED_MEDIA_TYPE" },
    422: { description: "VALIDATION_FAILED" },
  },
});

// ── Dashboard reports (spec 11 §5) ──────────────────────────────────────────

const STAFF = { 401: { description: "UNAUTHENTICATED" }, 403: { description: "PERMISSION_DENIED (analytics)" } };
const json = (schema: z.ZodType, description: string) => ({ description, content: { "application/json": { schema } } });
const RANGE = { 422: { description: "ANALYTICS_RANGE_INVALID (fields from, to)" } };

const reports: [string, z.ZodType, string][] = [
  ["/api/analytics/overview", overviewReportContract, "A-STATS-01: KPIs, summary line, trend, top articles and sources"],
  ["/api/analytics/traffic", trafficReportContract, "A-STATS-02: users and views over time with publishing markers"],
  ["/api/analytics/sources", sourcesReportContract, "A-STATS-03: source groups, WhatsApp campaigns, referrers"],
  ["/api/analytics/audience", audienceReportContract, "A-STATS-04: countries, devices, new vs returning, reading hours"],
  ["/api/analytics/compare", compareReportContract, "A-STATS-08: sections, types and story files"],
  ["/api/analytics/brief", briefReportContract, "A-STATS-09: daily brief views and item clicks"],
  ["/api/analytics/actions", readerActionsReportContract, "A-STATS-13: reader actions and the reading funnel"],
  ["/api/analytics/publishing", publishingReportContract, "A-STATS-14: the platform's publishing numbers"],
  ["/api/analytics/search", searchReportContract, "A-STATS-11: site search and Google Search Console"],
  ["/api/analytics/ai-traffic", aiTrafficReportContract, "A-STATS-16: readers sent by AI assistants"],
  ["/api/analytics/crawlers", crawlerReportContract, "A-STATS-17: AI crawler visits counted by the site"],
  ["/api/analytics/followers", followerReportContract, "A-STATS-12: follower counts typed in by hand"],
];

for (const [path, schema, summary] of reports)
  openApiRegistry.registerPath({ method: "get", path, summary, tags: ["analytics"], request: { query: reportQueryContract }, responses: { 200: json(schema, "The report; Google trouble shows in `sources`"), ...STAFF, ...RANGE } });

openApiRegistry.registerPath({
  method: "get",
  path: "/api/analytics/content",
  summary: "A-STATS-06: every article published in the period with its numbers (25 a page)",
  tags: ["analytics"],
  request: { query: contentQueryContract },
  responses: { 200: json(contentReportContract, "One page; meta.pagination"), ...STAFF, ...RANGE },
});

openApiRegistry.registerPath({
  method: "get",
  path: "/api/analytics/content/{articleId}",
  summary: "A-STATS-07: one article's report against the median of recent articles",
  tags: ["analytics"],
  request: { params: z.object({ articleId: z.uuid() }), query: reportQueryContract },
  responses: { 200: json(articleReportContract, "The article's report"), ...STAFF, 404: { description: "ARTICLE_NOT_FOUND" }, ...RANGE },
});

openApiRegistry.registerPath({
  method: "get",
  path: "/api/analytics/realtime",
  summary: "A-STATS-10: readers in the last 30 minutes (cached one minute)",
  tags: ["analytics"],
  request: { query: realtimeQueryContract },
  responses: { 200: json(realtimeReportContract, "Real-time numbers"), ...STAFF },
});

openApiRegistry.registerPath({
  method: "get",
  path: "/api/analytics/home-card",
  summary: "The dashboard home's analytics card and follower reminder",
  tags: ["analytics"],
  responses: { 200: json(analyticsHomeCardContract, "Last 7 days; Google waited on for 5 s at most"), 401: { description: "UNAUTHENTICATED" }, 403: { description: "PERMISSION_DENIED (analytics | followers)" } },
});

openApiRegistry.registerPath({
  method: "get",
  path: "/api/analytics/export/{report}",
  summary: "A report's table as CSV (UTF-8 with BOM), header row in the dashboard language",
  tags: ["analytics"],
  request: { params: z.object({ report: z.string() }), query: contentQueryContract },
  responses: { 200: { description: "The CSV file", content: { "text/csv": { schema: z.string() } } }, 401: { description: "UNAUTHENTICATED" }, 403: { description: "PERMISSION_DENIED (export)" }, 404: { description: "ANALYTICS_REPORT_NOT_FOUND" }, ...RANGE },
});

openApiRegistry.registerPath({
  method: "post",
  path: "/api/analytics/followers",
  summary: "Save a day's follower counts; empty platforms are skipped, a saved day is replaced",
  tags: ["analytics"],
  request: { body: { content: { "application/json": { schema: saveFollowerCountsRequestContract } } } },
  responses: { 201: json(z.array(followerCountContract), "The saved rows"), 401: { description: "UNAUTHENTICATED" }, 403: { description: "PERMISSION_DENIED (followers) or BAD_ORIGIN" }, 422: { description: "FOLLOWER_ENTRY_INVALID" } },
});

openApiRegistry.registerPath({
  method: "get",
  path: "/api/analytics/followers/{id}",
  summary: "One follower count, to correct it",
  tags: ["analytics"],
  request: { params: z.object({ id: z.uuid() }) },
  responses: { 200: json(followerCountContract, "The row"), 401: { description: "UNAUTHENTICATED" }, 403: { description: "PERMISSION_DENIED (followers)" }, 404: { description: "FOLLOWER_COUNT_NOT_FOUND" } },
});

openApiRegistry.registerPath({
  method: "patch",
  path: "/api/analytics/followers/{id}",
  summary: "Correct one follower count",
  tags: ["analytics"],
  request: { params: z.object({ id: z.uuid() }), body: { content: { "application/json": { schema: updateFollowerCountRequestContract } } } },
  responses: { 200: json(followerCountContract, "The row"), 401: { description: "UNAUTHENTICATED" }, 403: { description: "PERMISSION_DENIED (followers) or BAD_ORIGIN" }, 404: { description: "FOLLOWER_COUNT_NOT_FOUND" }, 422: { description: "FOLLOWER_ENTRY_INVALID" } },
});

openApiRegistry.registerPath({
  method: "delete",
  path: "/api/analytics/followers/{id}",
  summary: "Delete one follower count",
  tags: ["analytics"],
  request: { params: z.object({ id: z.uuid() }) },
  responses: { 204: { description: "Deleted" }, 401: { description: "UNAUTHENTICATED" }, 403: { description: "PERMISSION_DENIED (followers) or BAD_ORIGIN" }, 404: { description: "FOLLOWER_COUNT_NOT_FOUND" } },
});
