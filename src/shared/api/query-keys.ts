/** React Query key factory: one entry per resource. */
export const queryKeys = {
  health: {
    all: ["health"] as const,
    status: () => [...queryKeys.health.all, "status"] as const,
  },
  auth: {
    all: ["auth"] as const,
    me: () => [...queryKeys.auth.all, "me"] as const,
    sessions: () => [...queryKeys.auth.all, "sessions"] as const,
  },
  staff: {
    all: ["staff"] as const,
    list: (filters: Record<string, unknown>) => [...queryKeys.staff.all, "list", filters] as const,
    roles: () => [...queryKeys.staff.all, "roles"] as const,
    detail: (id: string) => [...queryKeys.staff.all, "detail", id] as const,
    activity: (id: string, page: number) => [...queryKeys.staff.all, "activity", id, page] as const,
    signIns: (id: string, page: number) => [...queryKeys.staff.all, "sign-ins", id, page] as const,
  },
  roles: {
    all: ["roles"] as const,
    list: () => [...queryKeys.roles.all, "list"] as const,
    detail: (id: string) => [...queryKeys.roles.all, "detail", id] as const,
    permissions: () => [...queryKeys.roles.all, "permissions"] as const,
  },
  media: {
    all: ["media"] as const,
    list: (filters: Record<string, unknown>) => [...queryKeys.media.all, "list", filters] as const,
    detail: (id: string) => [...queryKeys.media.all, "detail", id] as const,
  },
  articles: {
    all: ["articles"] as const,
    list: (filters: Record<string, unknown>) => [...queryKeys.articles.all, "list", filters] as const,
    detail: (id: string) => [...queryKeys.articles.all, "detail", id] as const,
    slugCheck: (slug: string, articleId?: string) => [...queryKeys.articles.all, "slug-check", slug, articleId ?? ""] as const,
    checklistQuestions: () => [...queryKeys.articles.all, "checklist-questions"] as const,
    shareText: (id: string, language: string) => [...queryKeys.articles.all, "share-text", id, language] as const,
    sectionOptions: () => [...queryKeys.articles.all, "section-options"] as const,
    previewLinks: (id: string, language: string) => [...queryKeys.articles.all, "preview-links", id, language] as const,
    versions: (id: string, language: string) => [...queryKeys.articles.all, "versions", id, language] as const,
    version: (id: string, language: string, revisionId: string) => [...queryKeys.articles.all, "version", id, language, revisionId] as const,
  },
  sections: {
    all: ["sections"] as const,
    list: () => [...queryKeys.sections.all, "list"] as const,
    detail: (id: string) => [...queryKeys.sections.all, "detail", id] as const,
  },
  tags: {
    all: ["tags"] as const,
    list: (filters: Record<string, unknown>) => [...queryKeys.tags.all, "list", filters] as const,
    detail: (id: string) => [...queryKeys.tags.all, "detail", id] as const,
    suggestions: (q: string, excludeIds: readonly string[]) => [...queryKeys.tags.all, "suggestions", q, [...excludeIds]] as const,
  },
  storyFiles: {
    all: ["story-files"] as const,
    list: (filters: Record<string, unknown>) => [...queryKeys.storyFiles.all, "list", filters] as const,
    detail: (id: string) => [...queryKeys.storyFiles.all, "detail", id] as const,
    options: (q: string) => [...queryKeys.storyFiles.all, "options", q] as const,
  },
  briefs: {
    all: ["briefs"] as const,
    list: (filters: Record<string, unknown>) => [...queryKeys.briefs.all, "list", filters] as const,
    detail: (id: string) => [...queryKeys.briefs.all, "detail", id] as const,
    articleOptions: (language: string, q: string) => [...queryKeys.briefs.all, "article-options", language, q] as const,
    /** The usual time alone; under "settings" so saving the "Daily brief" settings refreshes it. */
    usualTime: () => ["settings", "brief-usual-time"] as const,
  },
  breaking: {
    all: ["breaking"] as const,
    current: (language: string) => [...queryKeys.breaking.all, "current", language] as const,
    history: (filters: Record<string, unknown>) => [...queryKeys.breaking.all, "history", filters] as const,
    articleOptions: (language: string, q: string) => [...queryKeys.breaking.all, "article-options", language, q] as const,
  },
  live: {
    all: ["live"] as const,
    list: (filters: Record<string, unknown>) => [...queryKeys.live.all, "list", filters] as const,
    detail: (id: string) => [...queryKeys.live.all, "detail", id] as const,
    prefill: (articleId: string, language: string) => [...queryKeys.live.all, "prefill", articleId, language] as const,
  },
  settings: {
    all: ["settings"] as const,
    list: () => [...queryKeys.settings.all, "list"] as const,
    group: (key: string) => [...queryKeys.settings.all, "group", key] as const,
    history: (filters: Record<string, unknown>) => [...queryKeys.settings.all, "history", filters] as const,
    historyEntry: (id: string) => [...queryKeys.settings.all, "history-entry", id] as const,
    leadStories: () => [...queryKeys.settings.all, "lead-stories"] as const,
    leadStoryArticleOptions: (language: string, q: string, articleId: string | null) =>
      [...queryKeys.settings.all, "lead-story-article-options", language, q, articleId] as const,
    sitemapStatus: () => [...queryKeys.settings.all, "sitemap-status"] as const,
    aiCrawlerCheck: () => [...queryKeys.settings.all, "ai-crawler-check"] as const,
    google: () => [...queryKeys.settings.all, "google"] as const,
  },
  pages: {
    all: ["pages"] as const,
    list: () => [...queryKeys.pages.all, "list"] as const,
    detail: (id: string) => [...queryKeys.pages.all, "detail", id] as const,
    revisions: (id: string) => [...queryKeys.pages.all, "revisions", id] as const,
  },
  redirects: {
    all: ["redirects"] as const,
    list: (filters: Record<string, unknown>) => [...queryKeys.redirects.all, "list", filters] as const,
  },
  siteStatus: () => ["site-status"] as const,
  slugs: {
    check: (kind: string, slug: string, excludeId?: string) => ["slugs", kind, slug, excludeId ?? null] as const,
  },
  inbox: {
    all: ["inbox"] as const,
    counts: () => [...queryKeys.inbox.all, "counts"] as const,
  },
  contactMessages: {
    all: ["contact-messages"] as const,
    list: (filters: Record<string, unknown>) => [...queryKeys.contactMessages.all, "list", filters] as const,
    detail: (id: string) => [...queryKeys.contactMessages.all, "detail", id] as const,
  },
  works: {
    all: ["works"] as const,
    list: () => [...queryKeys.works.all, "list"] as const,
    detail: (id: string) => [...queryKeys.works.all, "detail", id] as const,
  },
  reviews: {
    all: ["reviews"] as const,
    list: () => [...queryKeys.reviews.all, "list"] as const,
    detail: (id: string) => [...queryKeys.reviews.all, "detail", id] as const,
  },
  proofreadingRequests: {
    all: ["proofreading-requests"] as const,
    list: (filters: Record<string, unknown>) => [...queryKeys.proofreadingRequests.all, "list", filters] as const,
    detail: (id: string) => [...queryKeys.proofreadingRequests.all, "detail", id] as const,
  },
  readerData: {
    all: ["reader-data"] as const,
    find: (q: string, requestId: string) => [...queryKeys.readerData.all, "find", q, requestId] as const,
  },
  analytics: {
    all: ["analytics"] as const,
    report: (report: string, query: Record<string, unknown>) => [...queryKeys.analytics.all, report, query] as const,
    article: (articleId: string, query: Record<string, unknown>) => [...queryKeys.analytics.all, "article", articleId, query] as const,
    realtime: (language: string) => [...queryKeys.analytics.all, "realtime", language] as const,
    homeCard: () => [...queryKeys.analytics.all, "home-card"] as const,
    followers: (query: Record<string, unknown>) => [...queryKeys.analytics.all, "followers", query] as const,
  },
} as const;
