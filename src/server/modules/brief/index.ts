// Public surface of the brief module (spec 06). Importing it also registers its routes in the OpenAPI document.
import "./http/brief.openapi";

export {
  createBriefArticleOptionsHandler,
  createBriefStatusHandler,
  createCreateBriefHandler,
  createDeleteBriefHandler,
  createGetBriefHandler,
  createListBriefsHandler,
  createPublishBriefHandler,
  createSaveBriefHandler,
  createScheduleBriefHandler,
} from "./http/brief.routes";
export type {
  BriefArticleCard,
  BriefArticleOption,
  BriefArticlePrefill,
  BriefAudioSummary,
  BriefChecklist,
  BriefMedia,
  BriefSettings,
  MediaCheck as BriefMediaCheck,
  PublicRefresh as BriefPublicRefresh,
  PublishedArticles as BriefPublishedArticles,
  ReaderNotifications as BriefReaderNotifications,
  SearchEngines as BriefSearchEngines,
} from "./application/ports/brief-ports";
export { NoReaderNotifications } from "./application/ports/brief-ports";
export { PublishDueBriefs } from "./application/publish-due-briefs.use-case";
export { BriefMediaLabels } from "./application/brief-media-labels";
// Public reads for the brief pages, the home block and the sitemap (spec 06 §4.1); used from slice 2.
export {
  GetHomeBrief,
  GetPublicBrief,
  ListBriefSitemapEntries,
  ListPublicBriefs,
  type GetPublicBriefResult,
  type HomeBriefView,
  type PublicBriefArchive,
  type PublicBriefItem,
  type PublicBriefView,
} from "./application/public.use-cases";
