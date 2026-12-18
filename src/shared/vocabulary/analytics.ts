/**
 * Spec 11 · Analytics words shared by the server, the contracts and the dashboard: report ranges,
 * source groups, AI assistants, follower platforms and the reports that export to CSV.
 */
export const REPORT_RANGES = ["today", "7d", "28d", "90d", "12m", "custom"] as const;
export type ReportRange = (typeof REPORT_RANGES)[number];

export const COMPARE_MODES = ["previous", "lastYear", "none"] as const;
export type CompareMode = (typeof COMPARE_MODES)[number];

export const REPORT_LANGUAGES = ["all", "ar", "en"] as const;
export type ReportLanguage = (typeof REPORT_LANGUAGES)[number];

export const GRANULARITIES = ["hour", "day", "week", "month"] as const;
export type Granularity = (typeof GRANULARITIES)[number];

/** Traffic source groups (spec 11 §2.5), in the order the dashboard lists them. */
export const SOURCE_GROUPS = ["whatsapp", "snapchat", "instagram", "x", "google_search", "google_news", "direct", "ai_assistants", "other"] as const;
export type SourceGroup = (typeof SOURCE_GROUPS)[number];

/** AI assistants told apart in A-STATS-16. */
export const AI_ASSISTANTS = ["chatgpt", "perplexity", "gemini", "copilot", "claude", "other_ai"] as const;
export type AiAssistant = (typeof AI_ASSISTANTS)[number];

/** Platforms whose follower counts are typed in by hand (A-STATS-12); the database checks the same list. */
export const FOLLOWER_PLATFORMS = ["whatsapp_ar", "whatsapp_en", "x", "instagram", "snapchat", "youtube"] as const;
export type FollowerPlatform = (typeof FOLLOWER_PLATFORMS)[number];

/** Reports with a table that exports to CSV (spec 11 §2.9), as they appear in `/api/analytics/{report}/export.csv`. */
export const EXPORTABLE_REPORTS = ["overview", "traffic", "sources", "audience", "content", "compare", "brief", "actions", "publishing", "search", "ai-traffic", "crawlers"] as const;
export type ExportableReport = (typeof EXPORTABLE_REPORTS)[number];

/** Where a report's numbers come from, shown as chips on every chart card. */
export const REPORT_SOURCE_KINDS = ["ga4", "ga4_realtime", "search_console", "platform", "manual"] as const;
export type ReportSourceKind = (typeof REPORT_SOURCE_KINDS)[number];

export const REPORT_SOURCE_STATUSES = ["ok", "stale", "not_connected", "failing", "waiting_for_dimension"] as const;
export type ReportSourceStatus = (typeof REPORT_SOURCE_STATUSES)[number];

/** CSV header words (spec 11 §2.9): the export's header row is in the dashboard language of the person exporting. */
export const CSV_COLUMNS = {
  date: { ar: "التاريخ", en: "Date" },
  users: { ar: "المستخدمون", en: "Users" },
  views: { ar: "المشاهدات", en: "Views" },
  sessions: { ar: "الجلسات", en: "Sessions" },
  group: { ar: "المصدر", en: "Source" },
  country: { ar: "الدولة", en: "Country" },
  title: { ar: "العنوان", en: "Headline" },
  language: { ar: "اللغة", en: "Language" },
  section: { ar: "القسم", en: "Section" },
  type: { ar: "النوع", en: "Type" },
  storyFile: { ar: "الملف", en: "Story file" },
  publishedAt: { ar: "تاريخ النشر", en: "Published" },
  engagementSeconds: { ar: "متوسط وقت التفاعل (ثانية)", en: "Average engagement (seconds)" },
  reached75: { ar: "وصلوا 75%", en: "Reached 75%" },
  shares: { ar: "المشاركات", en: "Shares" },
  whatsappJoins: { ar: "انضمام للواتساب", en: "WhatsApp joins" },
  platformViews: { ar: "مشاهدات المنصة", en: "Platform views" },
  kind: { ar: "النوع", en: "Kind" },
  name: { ar: "الاسم", en: "Name" },
  articles: { ar: "المقالات", en: "Articles" },
  items: { ar: "البنود", en: "Items" },
  count: { ar: "العدد", en: "Count" },
  term: { ar: "كلمة البحث", en: "Search term" },
  searches: { ar: "مرات البحث", en: "Searches" },
  assistant: { ar: "المساعد", en: "Assistant" },
  bot: { ar: "الزاحف", en: "Crawler" },
  visits: { ar: "الزيارات", en: "Visits" },
  verified: { ar: "موثّقة", en: "Verified" },
  refused: { ar: "مرفوضة", en: "Refused" },
} as const;
export type CsvColumn = keyof typeof CSV_COLUMNS;
