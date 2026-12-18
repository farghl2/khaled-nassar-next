import { z } from "zod";
import { AI_ASSISTANTS, COMPARE_MODES, FOLLOWER_PLATFORMS, GRANULARITIES, REPORT_LANGUAGES, REPORT_RANGES, REPORT_SOURCE_KINDS, REPORT_SOURCE_STATUSES, SOURCE_GROUPS } from "@/shared/vocabulary/analytics";

/**
 * Analytics API (spec 11 §5). Phase 1 tracking: the platform view counter's beacon (T-DATA-01).
 * The browser imports only the types.
 */

export const recordArticleViewRequestContract = z
  .object({
    articleId: z.uuid(),
    language: z.enum(["ar", "en"]),
  })
  .meta({ id: "RecordArticleViewRequest" });

export type RecordArticleViewRequest = z.infer<typeof recordArticleViewRequestContract>;

// ── Reports (spec 11 §4–5) ──────────────────────────────────────────────────

const day = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
const language = z.enum(["ar", "en"]);
const sourceGroup = z.enum(SOURCE_GROUPS);

export const reportQueryContract = z
  .object({
    range: z.enum(REPORT_RANGES).default("28d"),
    from: day.optional(),
    to: day.optional(),
    compare: z.enum(COMPARE_MODES).default("previous"),
    language: z.enum(REPORT_LANGUAGES).default("all"),
  })
  .meta({ id: "ReportQuery" });
export type ReportQueryDto = z.input<typeof reportQueryContract>;

export const contentQueryContract = reportQueryContract
  .extend({
    section: z.string().max(100).optional(),
    type: z.string().max(40).optional(),
    storyFile: z.string().max(200).optional(),
    sort: z.enum(["publishedAt", "views", "users", "engagementSeconds", "reached75", "shares", "platformViews"]).default("views"),
    direction: z.enum(["asc", "desc"]).default("desc"),
    page: z.coerce.number().int().min(1).max(1000).default(1),
  })
  .meta({ id: "ContentReportQuery" });
export type ContentQueryDto = z.input<typeof contentQueryContract>;

export const realtimeQueryContract = z.object({ language: z.enum(REPORT_LANGUAGES).default("all") });

const reportSource = z.object({
  kind: z.enum(REPORT_SOURCE_KINDS),
  status: z.enum(REPORT_SOURCE_STATUSES),
  asOf: z.string().nullable(),
  missingDimensions: z.array(z.string()).optional(),
});
export type ReportSourceDto = z.infer<typeof reportSource>;

/** Every report answers this shape: Google trouble is a source status, never an error (spec 11 §4). */
const reportResult = <T extends z.ZodType>(data: T, id: string) => z.object({ data: data.nullable(), sources: z.array(reportSource) }).meta({ id });

const kpi = z.object({ value: z.number(), previous: z.number().nullable(), change: z.union([z.number(), z.literal("new")]).nullable(), trend: z.array(z.number()) });
export type KpiDto = z.infer<typeof kpi>;
const point = z.object({ bucket: z.string(), users: z.number(), views: z.number() });
const keyed = z.object({ key: z.string(), users: z.number() });

export const overviewReportContract = reportResult(
  z.object({
    summary: z.union([z.object({ kind: z.literal("flat") }), z.object({ kind: z.enum(["up", "down"]), metric: z.enum(["views", "users"]), change: z.number(), topGroup: sourceGroup.nullable() })]).nullable(),
    users: kpi.nullable(),
    views: kpi.nullable(),
    engagementSeconds: kpi.nullable(),
    weeklyReturning: kpi.nullable(),
    whatsappFollowers: kpi.nullable(),
    articlesPublished: kpi,
    platformViews: kpi,
    usersOverTime: z.array(point),
    topArticles: z.array(z.object({ articleId: z.string(), language, title: z.string(), views: z.number() })),
    topSources: z.array(z.object({ group: sourceGroup, users: z.number() })),
    languages: z.array(z.object({ language, views: z.number() })),
  }),
  "OverviewReport",
);
export type OverviewReportDto = z.infer<typeof overviewReportContract>;

export const trafficReportContract = reportResult(
  z.object({
    granularity: z.enum(GRANULARITIES),
    series: z.array(point).nullable(),
    previous: z.array(point).nullable(),
    markers: z.array(z.object({ kind: z.enum(["article", "breaking", "brief"]), at: z.string(), title: z.string(), path: z.string(), views: z.number().nullable() })),
  }),
  "TrafficReport",
);
export type TrafficReportDto = z.infer<typeof trafficReportContract>;

export const sourcesReportContract = reportResult(
  z.object({
    groups: z.array(z.object({ group: sourceGroup, users: z.number(), sessions: z.number() })),
    overTime: z.array(z.object({ bucket: z.string(), group: sourceGroup, users: z.number() })),
    campaigns: z.array(z.object({ campaign: z.string(), clicks: z.number(), views: z.number() })),
    referrers: z.array(z.object({ source: z.string(), users: z.number() })),
  }),
  "SourcesReport",
);
export type SourcesReportDto = z.infer<typeof sourcesReportContract>;

export const audienceReportContract = reportResult(
  z.object({
    countries: z.array(keyed),
    kuwaitCities: z.array(keyed),
    devices: z.array(keyed),
    operatingSystems: z.array(keyed),
    newVsReturning: z.array(z.object({ bucket: z.string(), new: z.number(), returning: z.number() })),
    siteLanguages: z.array(z.object({ language, users: z.number() })),
    browserLanguages: z.array(keyed),
    heatmap: z.array(z.object({ day: z.number(), hour: z.number(), users: z.number() })),
  }),
  "AudienceReport",
);
export type AudienceReportDto = z.infer<typeof audienceReportContract>;

const contentRow = z.object({
  articleId: z.string(),
  language,
  title: z.string(),
  section: z.string().nullable(),
  type: z.string().nullable(),
  storyFile: z.string().nullable(),
  publishedAt: z.string(),
  views: z.number().nullable(),
  users: z.number().nullable(),
  engagementSeconds: z.number().nullable(),
  reached75: z.number().nullable(),
  shares: z.number().nullable(),
  whatsappJoins: z.number().nullable(),
  platformViews: z.number(),
});
export type ContentRowDto = z.infer<typeof contentRow>;
const named = z.object({ slug: z.string(), name: z.string() });

export const contentReportContract = reportResult(
  z.object({ rows: z.array(contentRow), total: z.number(), page: z.number(), pageSize: z.number(), filters: z.object({ sections: z.array(named), types: z.array(z.string()), storyFiles: z.array(named) }) }),
  "ContentReport",
);
export type ContentReportDto = z.infer<typeof contentReportContract>;

export const articleReportContract = reportResult(
  z.object({
    article: z.object({ articleId: z.string(), translations: z.array(z.object({ language, title: z.string(), slug: z.string(), firstPublishedAt: z.string() })) }),
    views: z.number().nullable(),
    users: z.number().nullable(),
    engagementSeconds: z.number().nullable(),
    siteEngagementSeconds: z.number().nullable(),
    platformViews: z.array(z.object({ language, views: z.number() })),
    curve: z.array(z.object({ hour: z.number(), views: z.number(), median: z.number().nullable() })).nullable(),
    daily: z.array(z.object({ bucket: z.string(), views: z.number() })),
    sources: z.array(z.object({ group: sourceGroup, users: z.number() })),
    scroll: z.array(z.object({ percent: z.number(), readers: z.number() })),
    shares: z.array(z.object({ channel: z.string(), count: z.number() })),
    languages: z.array(z.object({ language, views: z.number(), users: z.number(), engagementSeconds: z.number() })),
  }),
  "ArticleReport",
);
export type ArticleReportDto = z.infer<typeof articleReportContract>;

const compareRow = z.object({ key: z.string(), label: z.string(), views: z.number(), articles: z.number() });
export const compareReportContract = reportResult(z.object({ sections: z.array(compareRow), types: z.array(compareRow), storyFiles: z.array(compareRow) }), "CompareReport");
export type CompareReportDto = z.infer<typeof compareReportContract>;

export const briefReportContract = reportResult(
  z.object({
    briefs: z.array(z.object({ language, briefDate: z.string(), views: z.number().nullable(), items: z.number() })),
    itemClicks: z.array(z.object({ briefDate: z.string(), position: z.number(), headline: z.string().nullable(), clicks: z.number() })),
  }),
  "BriefReport",
);
export type BriefReportDto = z.infer<typeof briefReportContract>;

export const readerActionsReportContract = reportResult(
  z.object({
    totals: z.array(z.object({ event: z.enum(["whatsapp_join_click", "share_click"]), count: z.number(), previous: z.number().nullable() })),
    overTime: z.array(z.object({ bucket: z.string(), whatsappJoins: z.number(), shares: z.number() })),
    funnel: z.object({ viewed: z.number(), reached75: z.number(), acted: z.number() }),
  }),
  "ReaderActionsReport",
);
export type ReaderActionsReportDto = z.infer<typeof readerActionsReportContract>;

export const publishingReportContract = reportResult(
  z.object({
    bucketSize: z.enum(["day", "week", "month"]),
    perBucket: z.array(z.object({ bucket: z.string(), type: z.string(), language, count: z.number() })),
    briefDays: z.array(z.object({ language, published: z.number(), days: z.number() })),
    translationHours: z.number().nullable(),
    corrections: z.array(z.object({ month: z.string(), count: z.number() })),
  }),
  "PublishingReport",
);
export type PublishingReportDto = z.infer<typeof publishingReportContract>;

const termCount = z.object({ term: z.string(), searches: z.number() });
export const searchReportContract = reportResult(
  z.object({
    site: z.object({ top: z.array(termCount), noResults: z.array(termCount) }),
    google: z
      .object({
        queries: z.array(z.object({ query: z.string(), language: language.nullable(), clicks: z.number(), impressions: z.number(), ctr: z.number(), position: z.number() })),
        lowCtr: z.array(z.object({ page: z.string(), impressions: z.number(), ctr: z.number() })),
        averageCtr: z.number(),
      })
      .nullable(),
  }),
  "SearchReport",
);
export type SearchReportDto = z.infer<typeof searchReportContract>;

export const realtimeReportContract = reportResult(
  z.object({
    activeUsers: z.number(),
    perMinute: z.array(z.object({ minutesAgo: z.number(), users: z.number() })),
    pages: z.array(z.object({ title: z.string(), views: z.number() })),
    countries: z.array(keyed),
    devices: z.array(keyed),
    todaySources: z.array(z.object({ group: sourceGroup, users: z.number() })).nullable(),
  }),
  "RealtimeReport",
);
export type RealtimeReportDto = z.infer<typeof realtimeReportContract>;

export const aiTrafficReportContract = reportResult(
  z.object({
    assistants: z.array(z.object({ assistant: z.enum(AI_ASSISTANTS), users: z.number() })),
    overTime: z.array(z.object({ bucket: z.string(), assistant: z.enum(AI_ASSISTANTS), users: z.number() })),
    aiUsers: z.number(),
    share: z.number(),
    landingPages: z.array(z.object({ path: z.string(), users: z.number() })),
  }),
  "AiTrafficReport",
);
export type AiTrafficReportDto = z.infer<typeof aiTrafficReportContract>;

const botGroup = z.enum(["answer", "training", "other"]);
export const crawlerReportContract = reportResult(
  z.object({
    perDay: z.array(z.object({ day: z.string(), group: botGroup, visits: z.number() })),
    bots: z.array(z.object({ bot: z.string(), group: botGroup, visits: z.number(), verified: z.number(), refused: z.number() })),
    paths: z.array(z.object({ path: z.string(), visits: z.number() })),
    unvisited: z.array(z.object({ articleId: z.string(), language, title: z.string(), path: z.string(), firstPublishedAt: z.string() })),
  }),
  "CrawlerReport",
);
export type CrawlerReportDto = z.infer<typeof crawlerReportContract>;

export const analyticsHomeCardContract = reportResult(
  z.object({ users: z.number().nullable(), views: z.number().nullable(), weeklyReturning: z.number().nullable(), followerReminderDue: z.boolean().nullable() }),
  "AnalyticsHomeCard",
);
export type AnalyticsHomeCardDto = z.infer<typeof analyticsHomeCardContract>;

// ── Follower counts (A-STATS-12) ────────────────────────────────────────────

const followerPlatform = z.enum(FOLLOWER_PLATFORMS);
const followers = z.number().int().min(0).max(100_000_000);

export const followerCountContract = z.object({ id: z.uuid(), platform: followerPlatform, recordedOn: z.string(), followers: z.number(), recordedBy: z.string().nullable() }).meta({ id: "FollowerCount" });
export type FollowerCountDto = z.infer<typeof followerCountContract>;

export const saveFollowerCountsRequestContract = z
  .object({ recordedOn: day, counts: z.object({ whatsapp_ar: followers.nullable().optional(), whatsapp_en: followers.nullable().optional(), x: followers.nullable().optional(), instagram: followers.nullable().optional(), snapchat: followers.nullable().optional(), youtube: followers.nullable().optional() }) })
  .meta({ id: "SaveFollowerCountsRequest" });
export type SaveFollowerCountsRequestDto = z.infer<typeof saveFollowerCountsRequestContract>;

export const updateFollowerCountRequestContract = z.object({ followers }).meta({ id: "UpdateFollowerCountRequest" });
export type UpdateFollowerCountRequestDto = z.infer<typeof updateFollowerCountRequestContract>;

export const followerReportContract = reportResult(
  z.object({
    rows: z.array(followerCountContract),
    latest: z.array(z.object({ platform: followerPlatform, recordedOn: z.string(), followers: z.number() })),
    reminderDue: z.boolean(),
  }),
  "FollowerReport",
);
export type FollowerReportDto = z.infer<typeof followerReportContract>;
