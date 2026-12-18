// Public surface of the live module (spec 06): the lead-story pin and the breaking banner.
// Importing it also registers its routes in the OpenAPI document.
import "./http/lead-story.openapi";
import "./http/breaking.openapi";
import "./http/live.openapi";

export {
  createGetLeadStoryPinsHandler,
  createLeadStoryArticleOptionsHandler,
  createPinLeadStoryHandler,
  createRemoveLeadStoryPinHandler,
} from "./http/lead-story.routes";
export {
  createBreakingArticleOptionsHandler,
  createChangeBreakingHandler,
  createGetCurrentBreakingHandler,
  createHideBreakingHandler,
  createListBreakingHandler,
  createPublicBreakingHandler,
  createShowBreakingHandler,
} from "./http/breaking.routes";
export {
  NoBreakingNotifications,
  type BreakingNotifications,
  type FailureReporter as LiveFailureReporter,
  type PublishedArticles as LivePublishedArticles,
  type StaffNames as LiveStaffNames,
} from "./application/ports/live-ports";
export { GetLeadStoryPins } from "./application/get-lead-story-pins.use-case";
export { GetPublicLeadStory, type PublicLeadStory } from "./application/get-public-lead-story.use-case";
export { PinLeadStory } from "./application/pin-lead-story.use-case";
export { RemoveLeadStoryPin } from "./application/remove-lead-story-pin.use-case";
export { SearchLeadStoryArticles } from "./application/search-lead-story-articles.use-case";
export { PrismaHomePinRepository } from "./infrastructure/prisma-home-pin-repository";

export { BreakingViews } from "./application/breaking-views";
export { ChangeBreaking } from "./application/change-breaking.use-case";
export { EndBreakingForArticle } from "./application/end-breaking-for-article.use-case";
export { GetCurrentBreaking } from "./application/get-current-breaking.use-case";
export { GetPublicBreaking } from "./application/get-public-breaking.use-case";
export { HideBreaking } from "./application/hide-breaking.use-case";
export { ListBreakingHistory } from "./application/list-breaking-history.use-case";
export { SearchBreakingArticles } from "./application/search-breaking-articles.use-case";
export { ShowBreaking } from "./application/show-breaking.use-case";
export { StartBreakingFromArticle } from "./application/start-breaking-from-article.use-case";
export { PrismaBreakingAlertRepository } from "./infrastructure/prisma-breaking-alert-repository";
export { PrismaLiveCoverageLookup } from "./infrastructure/prisma-live-coverage-lookup";

export {
  createDeleteLiveUpdateHandler,
  createEditLiveUpdateHandler,
  createEndLiveHandler,
  createGetLiveHandler,
  createListLiveHandler,
  createPostLiveUpdateHandler,
  createPublicLiveHandler,
  createPublicLiveUpdatesHandler,
  createStartLiveHandler,
  createUpdateLiveHandler,
} from "./http/live.routes";
export { NoLiveNotifications, type LiveIndexNow, type LiveMedia, type LiveNotifications } from "./application/ports/live-ports";
export { EndLiveCoverage, StartLiveCoverage, UpdateLiveCoverage } from "./application/live-coverage.use-cases";
export { DeleteLiveUpdate, EditLiveUpdate, PostLiveUpdate } from "./application/live-updates.use-cases";
export { GetLiveCoverage, GetPublicLiveCoverage, LIVE_PAGE_SIZE, ListLiveCoverages, ListLiveSitemapEntries, type PublicLiveView } from "./application/live-reads.use-cases";
export type { LiveUpdateView } from "./application/live-views";
export { PrismaLiveCoverageRepository } from "./infrastructure/prisma-live-coverage-repository";
export { PrismaLiveMediaLabels } from "./infrastructure/prisma-live-media-labels";
