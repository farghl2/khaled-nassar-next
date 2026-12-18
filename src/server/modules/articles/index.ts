// Public surface of the articles module (spec 03). Importing it also registers its routes in the OpenAPI document.
import "./http/articles.openapi";

export { ArticlesTaxonomyUsage } from "./application/articles-taxonomy-usage";
export { ArticlesForStoryFiles } from "./application/articles-for-story-files";
// Spec 06: article lookups for the brief (and later live), and the short breaking checklist with spec 03's errors.
export { ArticlesForBrief, type ArticleCardForBrief, type ArticlePrefillForBrief } from "./application/articles-for-brief";
export { BreakingChecklist } from "./application/breaking-checklist";
export { ChecklistIncompleteError, ChecklistRiskyNotConfirmedError } from "./domain/article-errors";
export type { ChecklistAnswerInput, ChecklistQuestion, RecordedAnswer } from "./domain/publish-rules";
export {
  createChangeSlugHandler,
  createCheckSlugHandler,
  createCreateArticleHandler,
  createEditLockHandlers,
  createGetArticleHandler,
  createListArticlesHandler,
  createSaveVersionHandler,
  createSaveWorkingCopyHandler,
  createUpdateArticleSettingsHandler,
} from "./http/article-drafts.routes";
export { createListChecklistQuestionsHandler, createPublishHandler } from "./http/article-publishing.routes";
// Public reads for pages (spec 03 §4) and for spec 04's section, tag and opinion pages (spec 04 §2.12).
// Their result types live in shared/contracts/public-articles.contract.ts.
export {
  ListPublishedArticles,
  type ListPublishedArticlesInput,
  type ListPublishedArticlesOutput,
} from "./application/list-published-articles.use-case";
export { GetPublishedArticle } from "./application/get-published-article.use-case";
export { ListPublishedCorrections } from "./application/list-published-corrections.use-case";
export { ResolveArticlePath } from "./application/resolve-article-path.use-case";
export {
  createAddTranslationHandler,
  createArchiveHandler,
  createDuplicateHandler,
  createGetRevisionHandler,
  createListRevisionsHandler,
  createMarkUpToDateHandler,
  createPublishChangesHandler,
  createRestoreRevisionHandler,
  createRewordCorrectionHandler,
  createUnpublishHandler,
} from "./http/article-versions.routes";
export { ListRelatedArticles } from "./application/list-related-articles.use-case";
export {
  createCancelScheduleHandler,
  createPreviewLinkHandlers,
  createRejectHandler,
  createReplaceChecklistHandler,
  createRevokePreviewLinkHandler,
  createScheduleHandler,
  createSubmitHandler,
  createWithdrawHandler,
} from "./http/article-review.routes";
export { GetPreview } from "./application/get-preview.use-case";
export { PublishDueArticles } from "./application/publish-due-articles.use-case";
export { createCardLineHandler, createQuickPublishHandler, createSectionOptionsHandler, createShareCardHandler, createShareTextHandler } from "./http/article-distribution.routes";
export { createArticleFeedHandler, createArticleSitemapHandler, createIndexNowKeyHandler, createNewsSitemapHandler } from "./http/article-feeds.routes";
// Spec 09: the read adapter site search uses (read-only).
export { ArticlesForSearch, type ArticleForSearch } from "./infrastructure/prisma-articles-for-search";
// Spec 11: article facts for analytics (read-only).
export { ArticlesForAnalytics } from "./infrastructure/prisma-articles-for-analytics";
