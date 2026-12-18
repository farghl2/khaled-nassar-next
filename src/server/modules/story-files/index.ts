// Public surface of the story-files module (spec 05). Importing it also registers its routes in the OpenAPI document.
import "./http/story-files.openapi";

export {
  createAddKeyQuestionHandler,
  createAddTimelineEventHandler,
  createChangeStoryFileSlugHandler,
  createCheckStoryFileSlugHandler,
  createCreateStoryFileHandler,
  createDeleteKeyQuestionHandler,
  createDeleteStoryFileHandler,
  createDeleteTimelineEventHandler,
  createGetStoryFileHandler,
  createListStoryFilesHandler,
  createMoveTimelineEventHandler,
  createReorderKeyQuestionsHandler,
  createStoryFileOptionsHandler,
  createStoryFileStatusHandler,
  createUpdateKeyQuestionHandler,
  createUpdateStoryFileHandler,
  createUpdateTimelineEventHandler,
} from "./http/story-files.routes";
export type { ImageSummary, LinkedArticles, MediaCheck, PublicRefresh, SearchEngines, StoryFileMedia, StoryFileRedirects } from "./application/ports/story-file-ports";
export type { LinkedArticleFacts } from "./domain/timeline";
export {
  CountActiveStoryFiles,
  GetArticleStoryFileContext,
  GetStoryFileRefs,
  ResolveStoryFilesForLinking,
  SyncArticleTimelineEvents,
} from "./application/for-articles.use-cases";
export { createStoryFileFeedHandler, type FileArticles } from "./http/story-file-feed.routes";
export {
  GetPublicStoryFile,
  ListActiveStoryFiles,
  ListPublicStoryFiles,
  ListStoryFileArticleIds,
  ListStoryFileSitemapEntries,
  type GetPublicStoryFileResult,
  type PublicKeyQuestion,
  type PublicStoryFileCard,
  type PublicStoryFileView,
  type PublicTimelineEntry,
} from "./application/public.use-cases";
// Spec 09: the read adapter site search uses, and its change feed.
export { StoryFilesForSearch, type StoryFileChangeFeed, type StoryFileForSearch } from "./application/story-files-for-search";
