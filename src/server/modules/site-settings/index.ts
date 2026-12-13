// Public surface of the site-settings module (spec 08). Importing it also registers its routes in the OpenAPI document.
import "./http/settings.openapi";
import "./http/pages.openapi";
import "./http/google.openapi";

export {
  createGetSettingsGroupHandler,
  createGetSettingsHistoryEntryHandler,
  createGetSiteStatusHandler,
  createListSettingsGroupsHandler,
  createListLeadStoriesHandler,
  createListSettingsHistoryHandler,
  createRestoreSettingsChangeHandler,
  createSaveSettingsGroupHandler,
  createGetSitemapStatusHandler,
  createSubmitSitemapsHandler,
  createCheckAiCrawlerAccessHandler,
  createGetAiCrawlerCheckHandler,
} from "./http/settings.routes";
export { AiCrawlerPolicy, CheckAiCrawlerAccess, GetAiCrawlerCheck } from "./application/ai-crawlers.use-cases";
export type { ArticleLabel as SettingsArticleLabel, MediaCheck as SettingsMediaCheck, MediaPreview as SettingsMediaPreview, PublicSections as SettingsPublicSections, LeadStoryPins, SettingsMedia, SettingsTargets, SiteDeployment, StaffNames as SettingsStaffNames } from "./application/ports/site-settings-ports";
export { GetBriefUsualTime, GetDefaultLanguage, GetHomeLayout, GetSharingDefaults, GetSiteFrame, GetSiteIdentity, type SharingDefaults, type SiteFrame, type SiteIdentity } from "./application/public.use-cases";
export { ListLeadStories } from "./application/lead-stories.use-case";
export { GetAboutPage, GetJournalistFacts } from "./application/about.use-cases";
export {
  GetIndexNowKey,
  GetLlmsTxt,
  GetPublisherProfile,
  GetRobotsTxt,
  GetSeoDefaults,
  GetSiteIndexing,
  GetSitemapStatus,
  ListSitemapIndex,
  ListStaticSitemapEntries,
  RunSitemapSubmission,
  SUBMIT_SITEMAPS_JOB,
  SubmitSitemaps,
  type PublisherProfile,
  type SeoDefaults,
} from "./application/seo.use-cases";
export type { CrawlerPolicy, IndexNowSubmitter, JournalistProfile, RecentArticleUrls, SearchConsole } from "./application/ports/site-settings-ports";
export { buildSitemapIndex } from "./domain/machine-files/sitemap-index";
export { JOURNALIST_DEFAULTS } from "./domain/journalist-defaults";
export { createLlmsTxtHandler, createRobotsTxtHandler, createSitemapIndexHandler } from "./http/machine-files.routes";
export {
  createCreatePageHandler,
  createDeletePageHandler,
  createGetPageHandler,
  createListPageRevisionsHandler,
  createListPagesHandler,
  createPublishPageHandler,
  createRestorePageRevisionHandler,
  createUnpublishPageHandler,
  createUpdatePageHandler,
} from "./http/pages.routes";
export { CreatePage, DeletePage, GetPage, ListPageRevisions, ListPages, PublishPage, RestorePageRevision, UnpublishPage, UpdatePageDraft } from "./application/pages.use-cases";
export { CORRECTIONS_PAGE_SIZE, GetCorrectionsLog, GetPublishedPage, ListImageCredits, ListPublishedPages, type PublicPage, type PublishedPageLink } from "./application/public-pages.use-cases";
export type { CorrectionsLog, ImageCredit, ImageCredits, PageRedirects, PublishedCorrection } from "./application/ports/site-settings-ports";
export { BUILT_IN_PAGE_SLUGS, Page, type BuiltInPageKind, type PageBlock } from "./domain/page";
export { SeedBuiltInPages } from "./application/seed-built-in-pages.use-case";
export { createDeleteGoogleKeyHandler, createGetGoogleConnectionHandler, createSaveGoogleKeyHandler, createTestGoogleConnectionHandler } from "./http/google.routes";
export {
  DeleteGoogleKey,
  GetGoogleConnection,
  GetGoogleConnectionStatus,
  GetGoogleCredentials,
  GoogleConnectionCheck,
  GoogleKeyVault,
  GoogleSearchConsole,
  SaveGoogleKey,
  TestGoogleConnection,
  type GoogleConnectionView,
  type GoogleTestResult,
} from "./application/google.use-cases";
export type { GoogleCredentials } from "./application/ports/site-settings-ports";
