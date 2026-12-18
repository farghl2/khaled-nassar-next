import "server-only";
import { after } from "next/server";
import type { JobQueue } from "@/server/platform/job-queue/job-queue.port";
import { AfterResponseJobQueue } from "@/server/platform/job-queue/after-response-job-queue";
import { PROCESS_MEDIA_JOB } from "@/server/modules/media/application/media-jobs";
import { ProcessMedia } from "@/server/modules/media/application/process-media.use-case";
import { CleanAbandonedUploads } from "@/server/modules/media/application/clean-abandoned-uploads.use-case";
import { FailStuckMedia, INLINE_PROCESSING_TIMEOUT_MS } from "@/server/modules/media/application/fail-stuck-media.use-case";
import { SharpImageInspector } from "@/server/modules/media/infrastructure/sharp-image-inspector";
import { MusicMetadataAudioReader } from "@/server/modules/media/infrastructure/music-metadata-audio-reader";
import { PdfLibDocumentInspector } from "@/server/modules/media/infrastructure/pdf-lib-document-inspector";
import { createPrismaClient, type PrismaClient } from "@/server/platform/database/prisma-client";
import { PrismaTransactionRunner } from "@/server/platform/database/prisma-transaction-runner";
import { requireR2Config, serverEnv } from "@/server/platform/config/server-env";
import { SystemClock } from "@/server/platform/clock/system-clock";
import { UuidV7Generator } from "@/server/platform/ids/uuid-v7-generator";
import { PgBossJobQueue } from "@/server/platform/job-queue/pg-boss-job-queue";
import { PrismaAuditLog } from "@/server/platform/audit/prisma-audit-log";
import { PostgresRateLimiter } from "@/server/platform/rate-limit/postgres-rate-limiter";
import type { ActorResolver } from "@/server/platform/permissions/actor-resolver.port";
import { CheckHealth } from "@/server/modules/health/application/check-health.use-case";
import { PrismaDatabaseHealth } from "@/server/modules/health/infrastructure/prisma-database-health";
import { GetCurrentActor } from "@/server/modules/access/application/get-current-actor.use-case";
import { SignIn } from "@/server/modules/access/application/sign-in.use-case";
import { SignOut } from "@/server/modules/access/application/sign-out.use-case";
import { SessionLoader } from "@/server/modules/access/application/session-loader";
import { Argon2PasswordHasher } from "@/server/modules/access/infrastructure/argon2-password-hasher";
import { NodeTokenGenerator } from "@/server/modules/access/infrastructure/node-token-generator";
import { PrismaSessionRepository } from "@/server/modules/access/infrastructure/prisma-session-repository";
import { PrismaStaffRepository } from "@/server/modules/access/infrastructure/prisma-staff-repository";
import { CookieActorResolver } from "@/server/modules/access";
import { ChangePassword } from "@/server/modules/access/application/change-password.use-case";
import { ConfirmTwoFactorSetup } from "@/server/modules/access/application/confirm-two-factor-setup.use-case";
import { StartTwoFactorSetup } from "@/server/modules/access/application/start-two-factor-setup.use-case";
import { VerifyTwoFactor } from "@/server/modules/access/application/verify-two-factor.use-case";
import { AesGcmSecretBox } from "@/server/platform/crypto/aes-gcm-secret-box";
import { deriveAuthKey } from "@/server/platform/crypto/derive-key";
import { HmacKeyedHasher } from "@/server/modules/access/infrastructure/hmac-keyed-hasher";
import { OtplibTotpService } from "@/server/modules/access/infrastructure/otplib-totp-service";
import { PrismaBackupCodeRepository } from "@/server/modules/access/infrastructure/prisma-backup-code-repository";
import { ListMySessions } from "@/server/modules/access/application/list-my-sessions.use-case";
import { RegenerateBackupCodes } from "@/server/modules/access/application/regenerate-backup-codes.use-case";
import { RevokeOtherSessions } from "@/server/modules/access/application/revoke-other-sessions.use-case";
import { RevokeSession } from "@/server/modules/access/application/revoke-session.use-case";
import { UpdateMyPreferences } from "@/server/modules/access/application/update-my-preferences.use-case";
import { CreateStaffMember } from "@/server/modules/access/application/create-staff-member.use-case";
import { GetStaffActivity } from "@/server/modules/access/application/get-staff-activity.use-case";
import { GetStaffMember } from "@/server/modules/access/application/get-staff-member.use-case";
import { GetStaffSignIns } from "@/server/modules/access/application/get-staff-sign-ins.use-case";
import { ListStaffRoles } from "@/server/modules/access/application/list-staff-roles.use-case";
import { ListStaff } from "@/server/modules/access/application/list-staff.use-case";
import { ReactivateStaffMember } from "@/server/modules/access/application/reactivate-staff-member.use-case";
import { RemoveStaffMember } from "@/server/modules/access/application/remove-staff-member.use-case";
import { ResetStaffPassword } from "@/server/modules/access/application/reset-staff-password.use-case";
import { ResetStaffTwoFactor } from "@/server/modules/access/application/reset-staff-two-factor.use-case";
import { SuspendStaffMember } from "@/server/modules/access/application/suspend-staff-member.use-case";
import { UpdateStaffMember } from "@/server/modules/access/application/update-staff-member.use-case";
import { CreateRole } from "@/server/modules/access/application/create-role.use-case";
import { DeleteRole } from "@/server/modules/access/application/delete-role.use-case";
import { GetRole } from "@/server/modules/access/application/get-role.use-case";
import { ListPermissions } from "@/server/modules/access/application/list-permissions.use-case";
import { ListRoles } from "@/server/modules/access/application/list-roles.use-case";
import { UpdateRole } from "@/server/modules/access/application/update-role.use-case";
import { PrismaRoleRepository } from "@/server/modules/access/infrastructure/prisma-role-repository";
import { ExpireStaffAccess } from "@/server/modules/access/application/expire-staff-access.use-case";
import { CleanExpiredSessions } from "@/server/modules/access/application/clean-expired-sessions.use-case";
import { AssertMediaUsable } from "@/server/modules/media/application/assert-media-usable.use-case";
import { CompleteUpload } from "@/server/modules/media/application/complete-upload.use-case";
import { CreatePrivateLink } from "@/server/modules/media/application/create-private-link.use-case";
import { DeleteMedia } from "@/server/modules/media/application/delete-media.use-case";
import { GetMedia } from "@/server/modules/media/application/get-media.use-case";
import { ListMedia } from "@/server/modules/media/application/list-media.use-case";
import { ownerLabelKey, type OwnerLabels } from "@/server/modules/media/application/ports/owner-labels.port";
import { RecordMediaUsage } from "@/server/modules/media/application/record-media-usage.use-case";
import { StartUpload } from "@/server/modules/media/application/start-upload.use-case";
import { UpdateMediaDetails } from "@/server/modules/media/application/update-media-details.use-case";
import { PrismaMediaRepository } from "@/server/modules/media/infrastructure/prisma-media-repository";
import { PrismaMediaUploadRepository } from "@/server/modules/media/infrastructure/prisma-media-upload-repository";
import { R2FileStorage } from "@/server/modules/media/infrastructure/r2-file-storage";

import { NextPageRevalidator } from "@/server/platform/cache-revalidation/next-page-revalidator";
import type { PageRevalidator } from "@/server/platform/cache-revalidation/page-revalidator.port";
import { CheckSlug } from "@/server/modules/taxonomy/application/check-slug.use-case";
import { CreateSection } from "@/server/modules/taxonomy/application/create-section.use-case";
import { DeleteSection } from "@/server/modules/taxonomy/application/delete-section.use-case";
import { GetSection } from "@/server/modules/taxonomy/application/get-section.use-case";
import { ListSections } from "@/server/modules/taxonomy/application/list-sections.use-case";
import { ReorderSections } from "@/server/modules/taxonomy/application/reorder-sections.use-case";
import { UpdateSection } from "@/server/modules/taxonomy/application/update-section.use-case";
import { CreateTag } from "@/server/modules/taxonomy/application/create-tag.use-case";
import { DeleteTag } from "@/server/modules/taxonomy/application/delete-tag.use-case";
import { MergeTags } from "@/server/modules/taxonomy/application/merge-tags.use-case";
import { MoveArticlesAndDeleteSection } from "@/server/modules/taxonomy/application/move-articles-and-delete-section.use-case";
import { GetTag } from "@/server/modules/taxonomy/application/get-tag.use-case";
import { ListTags } from "@/server/modules/taxonomy/application/list-tags.use-case";
import { SuggestTags } from "@/server/modules/taxonomy/application/suggest-tags.use-case";
import { UpdateTag } from "@/server/modules/taxonomy/application/update-tag.use-case";
import {
  AssertSectionExists,
  GetSectionBySlug,
  GetTagBySlug,
  ListPublicSections,
  ResolveTags,
  SectionNotFoundError,
  TagsNotFoundError,
  type ArticleTaxonomyUsage,
  type SlugRedirects,
} from "@/server/modules/taxonomy";
import { AddSlugRedirect, FindRedirect, IsSlugReserved } from "@/server/modules/redirects";
import { PrismaRedirectRepository } from "@/server/modules/redirects/infrastructure/prisma-redirect-repository";
import { PrismaSectionRepository } from "@/server/modules/taxonomy/infrastructure/prisma-section-repository";
import { PrismaTagRepository } from "@/server/modules/taxonomy/infrastructure/prisma-tag-repository";
import { ArticlesTaxonomyUsage } from "@/server/modules/articles";
import { ArticlesForStoryFiles } from "@/server/modules/articles";
import { ArticlesForBrief, BreakingChecklist } from "@/server/modules/articles";
import {
  type BriefChecklist,
  type BriefMedia,
  type BriefPublishedArticles,
  type BriefSettings,
  BriefMediaLabels,
  GetHomeBrief,
  GetPublicBrief,
  ListBriefSitemapEntries,
  ListPublicBriefs,
  NoReaderNotifications,
  PublishDueBriefs,
} from "@/server/modules/brief";
import { AfterBriefChange } from "@/server/modules/brief/application/brief-support";
import { CancelBriefSchedule, PublishBrief, ScheduleBrief, UnpublishBrief } from "@/server/modules/brief/application/brief-publishing.use-cases";
import { BriefViews } from "@/server/modules/brief/application/brief-views";
import { CreateBrief } from "@/server/modules/brief/application/create-brief.use-case";
import { DeleteBrief } from "@/server/modules/brief/application/delete-brief.use-case";
import { GetBrief } from "@/server/modules/brief/application/get-brief.use-case";
import { ListBriefs } from "@/server/modules/brief/application/list-briefs.use-case";
import { SaveBrief } from "@/server/modules/brief/application/save-brief.use-case";
import { SearchBriefArticles } from "@/server/modules/brief/application/search-brief-articles.use-case";
import { PrismaBriefRepository } from "@/server/modules/brief/infrastructure/prisma-brief-repository";
import { buildMediaUrls } from "@/server/modules/media/application/media-mapper";
import type { LinkedArticles, PublicRefresh as StoryFileRefresh, StoryFileMedia, StoryFileRedirects } from "@/server/modules/story-files";
import { AfterFileChange } from "@/server/modules/story-files/application/after-file-change";
import {
  CountActiveStoryFiles,
  GetArticleStoryFileContext,
  GetStoryFileRefs,
  ResolveStoryFilesForLinking,
  SyncArticleTimelineEvents,
} from "@/server/modules/story-files/application/for-articles.use-cases";
import { CreateStoryFile } from "@/server/modules/story-files/application/create-story-file.use-case";
import { DeleteStoryFile } from "@/server/modules/story-files/application/delete-story-file.use-case";
import { GetStoryFileForEditing } from "@/server/modules/story-files/application/get-story-file.use-case";
import { AddKeyQuestion, DeleteKeyQuestion, ReorderKeyQuestions, UpdateKeyQuestion } from "@/server/modules/story-files/application/key-questions.use-cases";
import { ListStoryFileOptions, ListStoryFilesForDashboard } from "@/server/modules/story-files/application/list-story-files.use-case";
import { StoryFileReader } from "@/server/modules/story-files/application/story-file-reader";
import {
  GetPublicStoryFile,
  ListActiveStoryFiles,
  ListPublicStoryFiles,
  ListStoryFileArticleIds,
  ListStoryFileSitemapEntries,
} from "@/server/modules/story-files/application/public.use-cases";
import { ChangeStoryFileSlug, CheckStoryFileSlug } from "@/server/modules/story-files/application/story-file-slug.use-cases";
import { CloseStoryFile, MakeStoryFilePublic, ReopenStoryFile, RetryStoryFileRefresh } from "@/server/modules/story-files/application/story-file-status.use-cases";
import { StoryFileEditor } from "@/server/modules/story-files/application/story-file-support";
import { AddTimelineEvent, DeleteTimelineEvent, MoveTimelineEvent, UpdateTimelineEvent } from "@/server/modules/story-files/application/timeline.use-cases";
import { UpdateStoryFile } from "@/server/modules/story-files/application/update-story-file.use-case";
import { PrismaKeyQuestionRepository } from "@/server/modules/story-files/infrastructure/prisma-key-question-repository";
import { PrismaStoryFileRepository } from "@/server/modules/story-files/infrastructure/prisma-story-file-repository";
import { PrismaTimelineEventRepository } from "@/server/modules/story-files/infrastructure/prisma-timeline-event-repository";
import { PrismaArticleRepository } from "@/server/modules/articles/infrastructure/prisma-article-repository";
import { PrismaRevisionRepository } from "@/server/modules/articles/infrastructure/prisma-revision-repositories";
import { ArticleEditorAssembler } from "@/server/modules/articles/application/article-editor-view";
import { ArticleSlugAvailability } from "@/server/modules/articles/application/slug-availability";
import { ChangeSlug } from "@/server/modules/articles/application/change-slug.use-case";
import { CheckSlug as CheckArticleSlug } from "@/server/modules/articles/application/check-slug.use-case";
import { CreateArticle } from "@/server/modules/articles/application/create-article.use-case";
import { GetArticleForEditing } from "@/server/modules/articles/application/get-article-for-editing.use-case";
import { HoldEditLock } from "@/server/modules/articles/application/hold-edit-lock.use-case";
import { ListArticles } from "@/server/modules/articles/application/list-articles.use-case";
import { ReleaseEditLock } from "@/server/modules/articles/application/release-edit-lock.use-case";
import { SaveVersion } from "@/server/modules/articles/application/save-version.use-case";
import { SaveWorkingCopy } from "@/server/modules/articles/application/save-working-copy.use-case";
import { UpdateArticleSettings } from "@/server/modules/articles/application/update-article-settings.use-case";
import { GetPublishedArticle } from "@/server/modules/articles/application/get-published-article.use-case";
import { ListChecklistQuestions } from "@/server/modules/articles/application/list-checklist-questions.use-case";
import { ListPublishedArticles } from "@/server/modules/articles/application/list-published-articles.use-case";
import { PublishTranslation } from "@/server/modules/articles/application/publish-translation.use-case";
import { AfterPublicChange } from "@/server/modules/articles/application/after-public-change";
import { AddTranslation } from "@/server/modules/articles/application/add-translation.use-case";
import { CancelSchedule } from "@/server/modules/articles/application/cancel-schedule.use-case";
import { CreatePreviewLink } from "@/server/modules/articles/application/create-preview-link.use-case";
import { GetPreview } from "@/server/modules/articles/application/get-preview.use-case";
import { ListPreviewLinks } from "@/server/modules/articles/application/list-preview-links.use-case";
import { PublishDueArticles } from "@/server/modules/articles/application/publish-due-articles.use-case";
import { ReadableArticle } from "@/server/modules/articles/application/readable-article";
import { RejectTranslation } from "@/server/modules/articles/application/reject-translation.use-case";
import { ReplaceChecklistQuestions } from "@/server/modules/articles/application/replace-checklist-questions.use-case";
import { RevokePreviewLink } from "@/server/modules/articles/application/revoke-preview-link.use-case";
import { ScheduleTranslation } from "@/server/modules/articles/application/schedule-translation.use-case";
import { SubmitForReview } from "@/server/modules/articles/application/submit-for-review.use-case";
import { WithdrawFromReview } from "@/server/modules/articles/application/withdraw-from-review.use-case";
import { NodePreviewTokens } from "@/server/modules/articles/infrastructure/node-preview-tokens";
import { FetchIndexNowClient } from "@/server/modules/articles/infrastructure/fetch-index-now-client";
import { CanvasShareCardRenderer } from "@/server/modules/articles/infrastructure/canvas-share-card-renderer";
import { GetShareText } from "@/server/modules/articles/application/get-share-text.use-case";
import { QuickPublish } from "@/server/modules/articles/application/quick-publish.use-case";
import { RenderShareCard } from "@/server/modules/articles/application/render-share-card.use-case";
import { SetCardLine } from "@/server/modules/articles/application/set-card-line.use-case";
import { ListSectionOptions } from "@/server/modules/articles/application/list-section-options.use-case";
import { PrismaPreviewLinkRepository } from "@/server/modules/articles/infrastructure/prisma-preview-link-repository";
import { ListRelatedArticles } from "@/server/modules/articles/application/list-related-articles.use-case";
import { ArchiveArticle } from "@/server/modules/articles/application/archive-article.use-case";
import { DuplicateArticle } from "@/server/modules/articles/application/duplicate-article.use-case";
import { GetRevision } from "@/server/modules/articles/application/get-revision.use-case";
import { ListRevisions } from "@/server/modules/articles/application/list-revisions.use-case";
import { MarkTranslationUpToDate } from "@/server/modules/articles/application/mark-translation-up-to-date.use-case";
import { PublishChanges } from "@/server/modules/articles/application/publish-changes.use-case";
import { PublishGate } from "@/server/modules/articles/application/publish-gate";
import { RestoreRevision } from "@/server/modules/articles/application/restore-revision.use-case";
import { RewordCorrection } from "@/server/modules/articles/application/reword-correction.use-case";
import { UnpublishTranslation } from "@/server/modules/articles/application/unpublish-translation.use-case";
import { ResolveArticlePath } from "@/server/modules/articles/application/resolve-article-path.use-case";
import { NextArticleRefresh } from "@/server/modules/articles/infrastructure/next-article-refresh";
import {
  PrismaChecklistQuestionRepository,
  PrismaCorrectionRepository,
} from "@/server/modules/articles/infrastructure/prisma-revision-repositories";
import { CompletePublicUpload, CreateReaderFileDownload, DeleteReaderFile, GetMediaSummaries, GetReaderFiles, StartPublicUpload } from "@/server/modules/media";
import {
  type BreakingAnnouncements,
  type IndexNowClient,
  type ArticleRedirects,
  type ArticleStoryFiles,
  type MediaSummaries,
  type StaffNames,
  type ArticleTaxonomy,
  type MediaCheck,
  type MediaGateway,
} from "@/server/modules/articles/application/ports/article-ports";
import { ApplicationError } from "@/server/platform/errors/application-errors";
import { CACHE_TAGS } from "@/server/platform/cache-revalidation/cache-tags";
import {
  GetBriefUsualTime,
  GetDefaultLanguage,
  GetHomeLayout,
  GetSharingDefaults,
  GetSiteFrame,
  GetSiteIdentity,
  GetAboutPage,
  GetJournalistFacts,
  type SettingsMedia,
  type SettingsPublicSections,
  type SettingsStaffNames,
  type SettingsTargets,
  type SiteDeployment,
} from "@/server/modules/site-settings";
import {
  BreakingViews,
  ChangeBreaking,
  EndBreakingForArticle,
  GetCurrentBreaking,
  GetLeadStoryPins,
  GetPublicBreaking,
  GetPublicLeadStory,
  HideBreaking,
  ListBreakingHistory,
  NoBreakingNotifications,
  PinLeadStory,
  PrismaBreakingAlertRepository,
  PrismaHomePinRepository,
  PrismaLiveCoverageLookup,
  RemoveLeadStoryPin,
  SearchBreakingArticles,
  SearchLeadStoryArticles,
  ShowBreaking,
  StartBreakingFromArticle,
  DeleteLiveUpdate,
  EditLiveUpdate,
  EndLiveCoverage,
  GetLiveCoverage,
  GetPublicLiveCoverage,
  ListLiveCoverages,
  ListLiveSitemapEntries,
  NoLiveNotifications,
  PostLiveUpdate,
  PrismaLiveCoverageRepository,
  PrismaLiveMediaLabels,
  StartLiveCoverage,
  UpdateLiveCoverage,
  type LiveFailureReporter,
  type LiveMedia,
  type LivePublishedArticles,
} from "@/server/modules/live";
import { GetSettingsHistoryEntry, ListSettingsHistory, RestoreSettingsChange } from "@/server/modules/site-settings/application/history.use-cases";
import { SettingsReader } from "@/server/modules/site-settings/application/settings-reader";
import { GetSettingsGroup, ListSettingsGroups, SaveSettingsGroup } from "@/server/modules/site-settings/application/settings.use-cases";
import { SettingsWriter } from "@/server/modules/site-settings/application/settings-writer";
import { GetSiteStatus } from "@/server/modules/site-settings/application/site-status.use-case";
import {
  GetIndexNowKey,
  GetLlmsTxt,
  GetPublisherProfile,
  GetRobotsTxt,
  GetSeoDefaults,
  GetSitemapStatus,
  ListSitemapIndex,
  ListStaticSitemapEntries,
  RunSitemapSubmission,
  SUBMIT_SITEMAPS_JOB,
  SubmitSitemaps,
  type CrawlerPolicy,
  type RecentArticleUrls,
} from "@/server/modules/site-settings";
import { PrismaSiteStatusStore } from "@/server/modules/site-settings/infrastructure/prisma-site-status-store";
import { FetchCrawlerProbe } from "@/server/modules/site-settings/infrastructure/fetch-crawler-probe";
import { AiCrawlerPolicy, CheckAiCrawlerAccess, GetAiCrawlerCheck } from "@/server/modules/site-settings/application/ai-crawlers.use-cases";
import { FetchIndexNowSubmitter } from "@/server/modules/site-settings/infrastructure/fetch-index-now-submitter";
import { FetchGoogleApis, GOOGLE_HOSTS, googleHostsAt } from "@/server/modules/site-settings/infrastructure/fetch-google-apis";
import { NodeServiceAccountKeys } from "@/server/modules/site-settings/infrastructure/node-service-account-keys";
import { PrismaSiteSecretStore } from "@/server/modules/site-settings/infrastructure/prisma-site-secret-store";
import {
  DeleteGoogleKey,
  GetGoogleConnection,
  GetGoogleConnectionStatus,
  GetGoogleCredentials,
  GoogleConnectionCheck,
  GoogleKeyVault,
  GoogleSearchConsole,
  RecordGoogleSync,
  SaveGoogleKey,
  TestGoogleConnection,
} from "@/server/modules/site-settings/application/google.use-cases";
import { AddManualRedirect, DeleteRedirect, ListRedirects, UpdateRedirect, type LivePages } from "@/server/modules/redirects";
import { randomBytes } from "node:crypto";
import { PrismaSettingChangeRepository, PrismaSettingsRepository } from "@/server/modules/site-settings/infrastructure/prisma-settings-repositories";
import { PrismaPageRepository, PrismaPageRevisionRepository } from "@/server/modules/site-settings/infrastructure/prisma-page-repositories";
import {
  CreatePage,
  DeletePage,
  GetCorrectionsLog,
  GetPage,
  GetPublishedPage,
  ListImageCredits,
  ListPageRevisions,
  ListPages,
  ListPublishedPages,
  PublishPage,
  RestorePageRevision,
  UnpublishPage,
  UpdatePageDraft,
  type CorrectionsLog,
  type ImageCredits,
  type PageRedirects,
} from "@/server/modules/site-settings";
import { ListPublishedCorrections } from "@/server/modules/articles";
import { ListPublicImageCredits } from "@/server/modules/media";
import {
  BulkUpdateContactMessages,
  ContactMessagesCounter,
  ContactMessagesReaderData,
  DeleteContactMessage,
  DeleteReaderData,
  FindReaderData,
  GetContactMessage,
  GetInboxCounts,
  ListContactMessages,
  PurgeExpiredReaderData,
  SendContactMessage,
  UpdateContactMessage,
  type StaffAlerts,
} from "@/server/modules/readers";
import { PrismaContactMessageRepository } from "@/server/modules/readers/infrastructure/prisma-contact-message-repository";
import {
  BulkUpdateProofreadingRequests,
  CreateReview,
  CreateWork,
  DeleteProofreadingRequest,
  DeleteReview,
  DeleteWork,
  GetProofreadingRequest,
  GetReview,
  GetSampleDownload,
  GetWork,
  ListAboutWorks,
  ListProofreadingRequests,
  ListPublicReviews,
  ListPublicWorks,
  ListReviews,
  ListWorks,
  ProofreadingRequestsCounter,
  ProofreadingRequestsReaderData,
  PurgeExpiredProofreadingRequests,
  ReorderReviews,
  ReorderWorks,
  SampleUploadInvalidError,
  SetReviewDisplay,
  StartSampleUpload,
  SubmitProofreadingRequest,
  UpdateProofreadingRequest,
  UpdateReview,
  UpdateWork,
  type PublicWorksRefresh,
  type RequestAlerts,
  type WorkMedia,
} from "@/server/modules/works";
import { PrismaProofreadingRequestRepository } from "@/server/modules/works/infrastructure/prisma-proofreading-request-repository";
import { PrismaReviewRepository, PrismaWorkRepository } from "@/server/modules/works/infrastructure/prisma-works-repositories";
import { HmacKeyedSigner } from "@/server/platform/crypto/keyed-signer";
import { PublicFormGuard } from "@/server/platform/public-forms";
import {
  IndexSearchDocument,
  PostgresSearchIndex,
  PrismaSearchQueryLog,
  PurgeOldSearchQueries,
  RecordSearch,
  ReindexSearch,
  SearchContent,
  SyncSearchIndex,
  type SearchableContentSource,
  type SearchHitImages,
  type SearchSectionNames,
  type StoryFileSuggestions,
} from "@/server/modules/search";
import { ArticlesForSearch } from "@/server/modules/articles";
import { StoryFilesForSearch } from "@/server/modules/story-files";
import {
  ArticleViewsFromCounter,
  DecideCrawlerAccess,
  FetchCrawlerIpRanges,
  ListMostRead,
  PrismaArticleViewCounter,
  PrismaCrawlerVisits,
  PrismaReportCache,
  PurgeAnalyticsData,
  RecordArticleView,
  RecordCrawlerVisit,
  RefreshCrawlerIpRanges,
  CachedGoogleRead,
  DeleteFollowerCount,
  GetFollowerCount,
  ExportReportCsv,
  FetchGa4Reports,
  FetchSearchConsoleReports,
  GetAiTraffic,
  GetAnalyticsHomeCard,
  GetArticleReport,
  GetAudience,
  GetBriefReport,
  GetCompare,
  GetContentTable,
  GetCrawlerActivity,
  GetOverview,
  GetPublishingActivity,
  GetReaderActions,
  GetRealtime,
  GetSearchReport,
  GetSources,
  GetTraffic,
  ListFollowerCounts,
  PrismaAnalyticsContent,
  PrismaCrawlerReports,
  PrismaFollowerCounts,
  SaveFollowerCounts,
  UpdateFollowerCount,
  type AiCrawlerPolicySource,
  type CrawlerPolicyView,
  type GoogleAccess,
  type ReportDeps,
  type ReportUseCases,
} from "@/server/modules/analytics";
import { GoogleClient } from "@/server/platform/google/google-client";
import { ArticlesForAnalytics } from "@/server/modules/articles";
import { GetAiCrawlerPolicy } from "@/server/modules/site-settings";
import { createRememberedValue } from "./remembered-value";
import { PrismaStoryFileChangeFeed } from "@/server/modules/story-files/infrastructure/prisma-story-file-change-feed";

/**
 * Builds use cases with their real adapters (manual dependency injection, ADR 012).
 * Everything is created lazily on first use, so importing a route never needs the database.
 */
let prisma: PrismaClient | undefined;

function database(): PrismaClient {
  prisma ??= createPrismaClient(serverEnv().DATABASE_URL);
  return prisma;
}

const clock = new SystemClock();
const ids = new UuidV7Generator();
const tokens = new NodeTokenGenerator();
const hasher = new Argon2PasswordHasher();

const staff = () => new PrismaStaffRepository(database());
const roles = () => new PrismaRoleRepository(database());
const sessions = () => new PrismaSessionRepository(database());
const sessionLoader = () => new SessionLoader(staff(), sessions(), tokens, clock);
const audit = () => new PrismaAuditLog(database(), ids);
const totp = new OtplibTotpService();
const secretBox = () => new AesGcmSecretBox(deriveAuthKey(serverEnv().AUTH_ENCRYPTION_KEY, "totp-secret-encryption"));
const codeHasher = () => new HmacKeyedHasher(deriveAuthKey(serverEnv().AUTH_ENCRYPTION_KEY, "backup-code-hashing"));
const backupCodes = () => new PrismaBackupCodeRepository(database(), ids);
const mediaRepo = () => new PrismaMediaRepository(database());
const mediaUploadRepo = () => new PrismaMediaUploadRepository(database());
/**
 * "Used in" names for the media library. Each owning module names its own rows; owner types without a
 * namer keep the stored title (spec 06 adds `daily_brief`).
 */
const ownerLabels: OwnerLabels = {
  async resolve(items) {
    const idsOf = (ownerType: string) => items.filter((item) => item.ownerType === ownerType).map((item) => item.ownerId);
    const [briefs, liveUpdates] = await Promise.all([new BriefMediaLabels(briefRepo()).labels(idsOf("daily_brief")), new PrismaLiveMediaLabels(database()).labels(idsOf("live_update"))]);
    return new Map([
      ...[...briefs].map(([ownerId, label]) => [ownerLabelKey({ ownerType: "daily_brief", ownerId }), label] as const),
      ...[...liveUpdates].map(([ownerId, label]) => [ownerLabelKey({ ownerType: "live_update", ownerId }), label] as const),
    ]);
  },
};
const fileStorage = new R2FileStorage(() => requireR2Config());
const txRunner = () => new PrismaTransactionRunner(database());
const sectionRepo = () => new PrismaSectionRepository(database());
const tagRepo = () => new PrismaTagRepository(database());
const articleRepo = () => new PrismaArticleRepository(database());
// Spec 04 §2.3: the articles module answers the taxonomy module's questions about articles.
const articleUsage = () => new ArticlesTaxonomyUsage(articleRepo(), audit());
// Built on first use, so importing a route never opens the database.
const articleTaxonomyUsage: ArticleTaxonomyUsage = {
  sectionUsage: (sectionId) => articleUsage().sectionUsage(sectionId),
  sectionUsageAll: () => articleUsage().sectionUsageAll(),
  tagUsage: (tagIds) => articleUsage().tagUsage(tagIds),
  lastPublishedAt: (kind, language) => articleUsage().lastPublishedAt(kind, language),
  moveTagLinks: (input) => articleUsage().moveTagLinks(input),
  removeTagLinks: (input) => articleUsage().removeTagLinks(input),
  moveSectionArticles: (input) => articleUsage().moveSectionArticles(input),
};
const revisionRepo = () => new PrismaRevisionRepository(database());

/** Articles ask the taxonomy module through its public use cases (spec 03 §4, spec 04 §2.12). */
const articleTaxonomy = (): ArticleTaxonomy => ({
  async findSection(sectionId) {
    try {
      return await new AssertSectionExists(sectionRepo()).execute({ sectionId });
    } catch (error) {
      if (error instanceof SectionNotFoundError) return null;
      throw error;
    }
  },
  async listSections() {
    return new ListPublicSections(sectionRepo(), articleTaxonomyUsage).execute({ language: "ar" });
  },
  async resolveTags(tagIds) {
    try {
      return { tags: await new ResolveTags(tagRepo()).execute({ tagIds }), missingIds: [] };
    } catch (error) {
      if (error instanceof TagsNotFoundError) return { tags: [], missingIds: [...error.missingIds] };
      throw error;
    }
  },
});

const MEDIA_REASONS: Record<string, Exclude<MediaCheck, { ok: true }>["reason"]> = {
  MEDIA_NOT_FOUND: "not_found",
  MEDIA_NOT_READY: "not_ready",
  MEDIA_TYPE_NOT_ALLOWED: "wrong_kind",
};

/** Articles ask the media module through AssertMediaUsable and RecordMediaUsage (spec 02 §4). */
const articleMedia = (): MediaGateway => ({
  async check(mediaId, kind, use) {
    try {
      return { ok: true, ...(await new AssertMediaUsable(mediaRepo()).execute({ mediaId, kind, use })) };
    } catch (error) {
      const reason = error instanceof ApplicationError ? MEDIA_REASONS[error.code] : undefined;
      if (reason) return { ok: false, reason };
      throw error;
    }
  },
  async recordUsage(ownerType, ownerId, role, mediaIds) {
    await new RecordMediaUsage(mediaRepo(), txRunner()).execute({ ownerType, ownerId, role, mediaIds });
  },
});
const articleEditor = () => new ArticleEditorAssembler(articleTaxonomy(), articleMedia(), articleStoryFiles());
const checklistRepo = () => new PrismaChecklistQuestionRepository(database());
const correctionRepo = () => new PrismaCorrectionRepository(database());
const articleRefresh = new NextArticleRefresh();
const articleMediaSummaries = (): MediaSummaries => ({
  summaries: (mediaIds) => new GetMediaSummaries(mediaRepo(), serverEnv().NEXT_PUBLIC_MEDIA_URL).execute({ mediaIds }),
});
/** Article URLs in the redirects module (spec 03 §2.6): kind "articles", both languages. */
const articleRedirects = (): ArticleRedirects => ({
  find: async (path) => (await new FindRedirect(redirectRepo()).execute({ path }))?.toPath ?? null,
  add: (oldSlug, newSlug, actorId) => addSlugRedirect().execute({ kind: "articles", oldSlug, newSlug, actorId }),
  isReserved: (slug, currentSlug) => isSlugReserved().execute({ kind: "articles", slug, ...(currentSlug ? { currentSlug } : {}) }),
});
const publishGate = () => new PublishGate(articleEditor(), checklistRepo());
/** Articles and story files ping IndexNow with the key kept in site_status (spec 08 §6). */
const indexNow = (): IndexNowClient => ({
  async submit(urls) {
    if (urls.length === 0) return;
    try {
      const key = await getIndexNowKey().execute();
      await new FetchIndexNowClient(key, serverEnv().NEXT_PUBLIC_SITE_URL).submit(urls);
    } catch (error) {
      console.warn("IndexNow skipped: no key", error);
    }
  },
});
const afterPublicChange = () => new AfterPublicChange(articleRepo(), articleRefresh, clock, indexNow(), serverEnv().NEXT_PUBLIC_SITE_URL);
const cardRenderer = new CanvasShareCardRenderer();
const previewLinkRepo = () => new PrismaPreviewLinkRepository(database());
const previewTokens = new NodePreviewTokens();
const readableArticle = () => new ReadableArticle(correctionRepo(), articleTaxonomy(), articleMediaSummaries(), staffNames());
const transitionDeps = () => ({ articles: articleRepo(), editor: articleEditor(), audit: audit(), clock });
const staffNames = (): StaffNames => ({
  async names(userIds) {
    const result = new Map<string, string>();
    for (const id of new Set(userIds)) {
      const member = await staff().findById(id);
      if (member) result.set(id, member.props.name);
    }
    return result;
  },
});
const articleSlugs = () => new ArticleSlugAvailability(articleRepo(), (slug) => articleRedirects().isReserved(slug));
const redirectRepo = () => new PrismaRedirectRepository(database());
const addSlugRedirect = () => new AddSlugRedirect(redirectRepo(), ids);
const isSlugReserved = () => new IsSlugReserved(redirectRepo());
const pageRevalidator: PageRevalidator = new NextPageRevalidator();
/** The taxonomy module's view of the redirects module (spec 04 §2.4). */
const taxonomyRedirects = (): SlugRedirects => ({
  add: (kind, oldSlug, newSlug, actorId) => addSlugRedirect().execute({ kind, oldSlug, newSlug, actorId }),
  isReserved: (kind, slug, currentSlug) => isSlugReserved().execute({ kind, slug, ...(currentSlug ? { currentSlug } : {}) }),
});
const usesWorker = () => serverEnv().JOB_RUNNER === "pg-boss";

/** Media processing in this process (no worker): sharp for images, JavaScript readers for audio and PDFs. */
const processMediaHere = (): ProcessMedia =>
  new ProcessMedia(mediaRepo(), fileStorage, new SharpImageInspector(), new MusicMetadataAudioReader(), new PdfLibDocumentInspector(), clock);

/** Without a worker, a file still processing after this long was stopped and is shown as failed. */
const processingTimeout = () => (usesWorker() ? undefined : { clock, timeoutMs: INLINE_PROCESSING_TIMEOUT_MS });

let pgBossQueue: PgBossJobQueue | undefined;
const jobQueue = (): JobQueue => {
  if (usesWorker()) {
    pgBossQueue ??= new PgBossJobQueue(serverEnv().DATABASE_URL);
    return pgBossQueue;
  }
  return new AfterResponseJobQueue(
    {
      [PROCESS_MEDIA_JOB]: (payload, { isFinalAttempt }) =>
        processMediaHere().execute({ mediaId: String(payload.mediaId), isFinalAttempt }),
    },
    after,
  );
};

// ─── Story files (spec 05) ───
const storyFileRepo = () => new PrismaStoryFileRepository(database());
const timelineEventRepo = () => new PrismaTimelineEventRepository(database());
const keyQuestionRepo = () => new PrismaKeyQuestionRepository(database());
/** Spec 05 §2.1: the articles module owns article_story_file and answers the story-files module's questions. */
const linkedArticles = (): LinkedArticles => new ArticlesForStoryFiles(articleRepo());
/** Article facts with the type (the About page's cards and selected articles, spec 08). */
const articleFacts = () => new ArticlesForStoryFiles(articleRepo());
/** Story files ask the media module through AssertMediaUsable, RecordMediaUsage and GetMediaSummaries. */
const storyFileMedia = (): StoryFileMedia => ({
  checkImage: (mediaId) => articleMedia().check(mediaId, "image", "featured_image"),
  recordImage: (storyFileId, mediaIds) => articleMedia().recordUsage("story_file", storyFileId, "featured_image", mediaIds),
  summaries: (mediaIds) => articleMediaSummaries().summaries(mediaIds),
});
/** File URLs in the redirects module: kind "files", both languages. */
const storyFileRedirects = (): StoryFileRedirects => ({
  add: (oldSlug, newSlug, actorId) => addSlugRedirect().execute({ kind: "files", oldSlug, newSlug, actorId }),
  isReserved: (slug, currentSlug) => isSlugReserved().execute({ kind: "files", slug, ...(currentSlug ? { currentSlug } : {}) }),
  find: async (path) => (await new FindRedirect(redirectRepo()).execute({ path }))?.toPath ?? null,
});
const storyFileRefresh: StoryFileRefresh = articleRefresh;
const storyFileReader = () => new StoryFileReader(timelineEventRepo(), linkedArticles());
/** Spec 05 §4: the articles module links articles to files through the story-files use cases built for it. */
const articleStoryFiles = (): ArticleStoryFiles => ({
  resolve: (storyFileIds, keepIds) => new ResolveStoryFilesForLinking(storyFileRepo()).execute({ storyFileIds, keepIds }),
  syncTimeline: async (articleId, storyFileIds, actorId) => {
    await new SyncArticleTimelineEvents(timelineEventRepo(), storyFileReader(), storyFileRepo(), clock, ids).execute({ articleId, storyFileIds, actorId });
  },
  refs: (storyFileIds) => new GetStoryFileRefs(storyFileRepo()).execute(storyFileIds),
  countActive: () => new CountActiveStoryFiles(storyFileRepo()).execute(),
  context: (articleId, storyFileIds, language) => new GetArticleStoryFileContext(storyFileRepo(), storyFileReader()).execute({ articleId, storyFileIds, language }),
});
const storyFileEditor = () => new StoryFileEditor(storyFileReader(), keyQuestionRepo(), storyFileMedia());
const afterFileChange = () => new AfterFileChange(storyFileRepo(), storyFileRefresh, indexNow(), audit(), clock, serverEnv().NEXT_PUBLIC_SITE_URL);
const fileStatusDeps = () => [storyFileRepo(), storyFileReader(), storyFileEditor(), afterFileChange(), audit(), txRunner(), clock] as const;
const timelineDeps = () => [storyFileRepo(), timelineEventRepo(), storyFileReader(), afterFileChange(), audit(), txRunner(), clock] as const;
const questionDeps = () => [storyFileRepo(), keyQuestionRepo(), linkedArticles(), storyFileReader(), afterFileChange(), audit(), txRunner(), clock] as const;

// ─── Daily brief (spec 06) ───
const briefRepo = () => new PrismaBriefRepository(database());
/** Spec 06 §2: the articles module answers the brief's questions about articles and owns the checklist. */
const briefArticles = (): BriefPublishedArticles => new ArticlesForBrief(articleRepo(), revisionRepo());
const briefChecklist = (): BriefChecklist => new BreakingChecklist(checklistRepo());
/** Brief audio goes through the media module like article media (spec 06 §4.3). */
const briefMedia = (): BriefMedia => ({
  checkAudio: (mediaId) => articleMedia().check(mediaId, "audio"),
  async audio(mediaId) {
    const item = await mediaRepo().findById(mediaId);
    if (!item) return null;
    const p = item.props;
    const url = buildMediaUrls(item, serverEnv().NEXT_PUBLIC_MEDIA_URL).audio ?? null;
    return { mediaId, status: p.status, bytes: p.bytes, durationSeconds: p.durationSeconds, url };
  },
  recordAudio: (briefId, mediaIds) => articleMedia().recordUsage("daily_brief", briefId, "audio", mediaIds),
});
/** Spec 06 §2.11: the usual time comes from the "Daily brief" settings group (07:00 until it is saved). */
const briefSettings = (): BriefSettings => ({ usualTime: () => new GetBriefUsualTime(settingsRepo()).execute() });
// Reader notifications are spec 09; until then nobody is told.
const afterBriefChange = () => new AfterBriefChange(articleRefresh, indexNow(), new NoReaderNotifications(), serverEnv().NEXT_PUBLIC_SITE_URL);
const briefViews = () => new BriefViews(briefArticles(), briefMedia(), serverEnv().NEXT_PUBLIC_SITE_URL);
const publishDueBriefs = () => new PublishDueBriefs(briefRepo(), afterBriefChange(), audit(), txRunner(), clock);

// ─── Lead story pin (spec 06 §2.12, live module) ───
const homePinRepo = () => new PrismaHomePinRepository(database());
/** The live module asks the articles module about articles through the same adapter as the brief (spec 06 §4.3). */
const liveArticles = (): LivePublishedArticles => new ArticlesForBrief(articleRepo(), revisionRepo());
/** A pin shows on the home page at once (`expire: 0`), like settings (spec 08 §2.4). */
const leadStoryRevalidator = new NextPageRevalidator("immediate");

// ─── Breaking banner (spec 06 slice 4, live module) ───
const breakingAlertRepo = () => new PrismaBreakingAlertRepository(database());
const liveCoverageLookup = () => new PrismaLiveCoverageLookup(database());
const breakingViews = () => new BreakingViews(liveArticles(), liveCoverageLookup(), staffNames());
// ─── Live coverage (spec 06 slices 7–8, live module) ───
const liveCoverageRepo = () => new PrismaLiveCoverageRepository(database());
/** Updates show on the live page at once (`expire: 0`): readers poll for them (spec 06 §2.8). */
const liveRevalidator = new NextPageRevalidator("immediate");
const liveMedia = (): LiveMedia => ({
  checkImage: async (mediaId) => {
    const check = await articleMedia().check(mediaId, "image", "live_update");
    return check.ok ? { ok: true } : check;
  },
  recordImage: (updateId, mediaIds) => articleMedia().recordUsage("live_update", updateId, "image", mediaIds),
  summaries: (mediaIds) => articleMediaSummaries().summaries(mediaIds),
});
const liveUpdateDeps = () => ({ coverages: liveCoverageRepo(), media: liveMedia(), pages: liveRevalidator, audit: audit(), tx: txRunner(), clock });

/** The banner after a publish never fails the publish (spec 06 §2.0): its failures go to the server log. */
const breakingFailures: LiveFailureReporter = {
  report(error, context) {
    console.error("[breaking] banner change failed after the article change", context, error);
  },
};
/**
 * Spec 03's BreakingAnnouncements, answered by the live module (spec 06 §2, articles item 2): publishing a
 * breaking article starts its banner, taking it off the site ends it. Reader notifications are spec 09.
 */
const breakingAnnouncements = (): BreakingAnnouncements => ({
  async published(input) {
    await new StartBreakingFromArticle(breakingAlertRepo(), new NoBreakingNotifications(), breakingFailures, audit(), txRunner(), ids, clock).execute(input);
  },
  async withdrawn(input) {
    await new EndBreakingForArticle(breakingAlertRepo(), breakingFailures, audit(), txRunner(), clock).execute(input);
  },
});

// ─── Site settings (spec 08) ───
const settingsRepo = () => new PrismaSettingsRepository(database());
const settingChangeRepo = () => new PrismaSettingChangeRepository(database());
/** Settings images go through the media module like article images (spec 08 §4, step 4 and 7). */
const settingsMedia = (): SettingsMedia => ({
  checkImage: (mediaId, role) => articleMedia().check(mediaId, "image", role),
  recordUsage: (ownerId, role, mediaIds) => articleMedia().recordUsage("site_setting", ownerId, role, mediaIds),
  async previews(mediaIds) {
    const summaries = await articleMediaSummaries().summaries(mediaIds);
    return new Map([...summaries].map(([id, image]) => [id, { url: image.url, width: image.width, height: image.height }]));
  },
});
const settingsStaffNames = (): SettingsStaffNames => staffNames();
/** "Sections" in the public menu: spec 04's public section list. */
const menuSections = (): SettingsPublicSections => ({
  list: (language) => new ListPublicSections(sectionRepo(), articleTaxonomyUsage).execute({ language }),
});
/** Menu items must point to existing sections (spec 04) and live static pages (spec 08 §3.3). */
const settingsTargets = (): SettingsTargets => ({
  async missingSections(sectionIds) {
    const live = new Set((await sectionRepo().findLive()).map((section) => section.props.id));
    return sectionIds.filter((id) => !live.has(id));
  },
  async missingPages(pageIds) {
    const live = new Set((await pageRepo().listLive()).map((page) => page.props.id));
    return pageIds.filter((id) => !live.has(id));
  },
  /** Selected articles on the About page: spec 03's article facts. */
  async articles(articleIds) {
    const facts = await articleFacts().facts(articleIds);
    return new Map(
      [...facts].filter(([, article]) => !article.archived).map(([id, article]) => {
        const title = (language: "ar" | "en") => article.translations.find((translation) => translation.language === language)?.title ?? null;
        const publishedIn = article.translations.filter((translation) => translation.published).map((translation) => translation.language);
        return [id, { title: { ar: title("ar"), en: title("en") }, publishedIn }];
      }),
    );
  },
});
const pageRepo = () => new PrismaPageRepository(database());
const pageRevisionRepo = () => new PrismaPageRevisionRepository(database());
/** Page slugs share the redirects table with the other kinds (spec 04 §2.4): /{lang}/{slug}. */
const pageRedirects = (): PageRedirects => ({
  isReserved: (slug, currentSlug) => isSlugReserved().execute({ kind: "pages", slug, ...(currentSlug ? { currentSlug } : {}) }),
  add: (oldSlug, newSlug, actorId) => addSlugRedirect().execute({ kind: "pages", oldSlug, newSlug, actorId }),
});
/** Static page changes must show at once, like settings (spec 08 §2.4). */
const staticPageRevalidator = new NextPageRevalidator("immediate");
const pageCommandDeps = () => [pageRepo(), pageRevisionRepo(), pageRedirects(), staticPageRevalidator, audit(), txRunner(), clock, ids] as const;
const listPublishedPages = () => new ListPublishedPages(pageRepo());
/** The corrections log reads spec 03's corrections (spec 08 §2.18). */
const correctionsLog: CorrectionsLog = {
  async list(input) {
    const { items, total } = await new ListPublishedCorrections(correctionRepo()).execute(input);
    return { items: items.map((item) => ({ id: item.id, description: item.description, correctedAt: item.correctedAt, articleTitle: item.articleTitle, articlePath: `/${input.language}/articles/${item.articleSlug}` })), total };
  },
};
/** The photo credits page's generated list (spec 08 §2.17), alt text in the page's language. */
const imageCredits: ImageCredits = {
  async list(language) {
    const credits = await new ListPublicImageCredits(mediaRepo(), serverEnv().NEXT_PUBLIC_MEDIA_URL).execute();
    return credits.map((credit) => ({ id: credit.id, url: credit.url, alt: (language === "ar" ? credit.altAr : credit.altEn) ?? null, credit: credit.credit, sourceUrl: credit.sourceUrl, license: credit.license }));
  },
};
const settingsReader = () => new SettingsReader(settingsRepo(), settingsMedia(), settingsStaffNames(), settingsTargets());
/** Settings changes must show on the next page view (spec 08 §2.4): immediate expiry. */
const settingsRevalidator = new NextPageRevalidator("immediate");
const settingsWriter = () =>
  new SettingsWriter(settingsRepo(), settingChangeRepo(), settingsReader(), settingsMedia(), settingsTargets(), settingsRevalidator, audit(), txRunner(), clock, ids);
const siteStatusStore = () => new PrismaSiteStatusStore(database());
const getIndexNowKey = () => new GetIndexNowKey(siteStatusStore(), () => randomBytes(16).toString("hex"), serverEnv().INDEXNOW_KEY);
/** robots.txt groups per crawler from the AI crawler policy (spec 08 §3.7). */
const crawlerPolicy = (): CrawlerPolicy => new AiCrawlerPolicy(settingsRepo());
const getRobotsTxt = () => new GetRobotsTxt(settingsRepo(), crawlerPolicy(), siteDeployment(), serverEnv().NEXT_PUBLIC_SITE_URL);
/** The journalist for structured data and llms.txt: the About settings (spec 08 §4). */
const journalistProfile = () => new GetJournalistFacts(settingsRepo(), settingsMedia());
const RECENT_PAGE = 100;
/** Article URLs first published in the last hours, both languages (IndexNow on "Submit again"). */
const recentArticleUrls: RecentArticleUrls = {
  async list(hours) {
    const since = clock.now().getTime() - hours * 60 * 60 * 1000;
    const urls: string[] = [];
    for (const language of ["ar", "en"] as const) {
      for (let page = 1; page <= 20; page += 1) {
        const { items } = await useCases.listPublishedArticles().execute({ language, page, pageSize: RECENT_PAGE });
        const recent = items.filter((card) => new Date(card.publishedAt).getTime() >= since);
        urls.push(...recent.map((card) => new URL(`/${language}/articles/${card.slug}`, serverEnv().NEXT_PUBLIC_SITE_URL).toString()));
        if (recent.length < items.length || items.length < RECENT_PAGE) break;
      }
    }
    return urls;
  },
};
/** The Google connection (spec 08 §2.14): the key sealed with its own purpose key, the REST APIs with fetch. */
const googleVault = () => new GoogleKeyVault(new PrismaSiteSecretStore(database()), new AesGcmSecretBox(deriveAuthKey(serverEnv().AUTH_ENCRYPTION_KEY, "google-service-account")));
const googleApis = () => new FetchGoogleApis(serverEnv().GOOGLE_API_BASE_URL ? googleHostsAt(serverEnv().GOOGLE_API_BASE_URL!) : GOOGLE_HOSTS);
const googleCheck = () => new GoogleConnectionCheck(googleApis(), clock);
const getGoogleConnection = () => new GetGoogleConnection(settingsRepo(), googleVault(), siteStatusStore());
const getGoogleCredentials = () => new GetGoogleCredentials(settingsRepo(), googleVault());
const runSitemapSubmission = () =>
  new RunSitemapSubmission(
    new GoogleSearchConsole(getGoogleCredentials(), googleApis()),
    new FetchIndexNowSubmitter(serverEnv().NEXT_PUBLIC_SITE_URL),
    getIndexNowKey(),
    recentArticleUrls,
    new ListStaticSitemapEntries(listPublishedPages()),
    siteStatusStore(),
    clock,
    serverEnv().NEXT_PUBLIC_SITE_URL,
  );
/** "Submit again" runs after the response, also on the VPS: it is a few HTTP calls (spec 08 §7). */
const sitemapJobs = (): JobQueue => new AfterResponseJobQueue({ [SUBMIT_SITEMAPS_JOB]: async () => void (await runSitemapSubmission().execute()) }, after);

/** Built routes without a slug, per language (the language home is never a redirect source). */
const FIXED_PUBLIC_PATHS = new Set(["files", "opinion", "about", "corrections", "article-not-found", "no-longer-available", "preview"]);
/**
 * Does a path still open a page (spec 08 §3.5)? A redirect from it would never be used. Static pages
 * are /{lang}/{slug}.
 */
const livePages: LivePages = {
  async isLive(path) {
    const [, language, kind, slug, ...rest] = path.split("/");
    if ((language !== "ar" && language !== "en") || !kind) return false;
    if (!slug) return FIXED_PUBLIC_PATHS.has(kind) || (await new GetPublishedPage(pageRepo()).execute({ language, slug: decodeURIComponent(kind) })) !== null;
    if (rest.length > 0) return false;
    const decoded = decodeURIComponent(slug);
    if (kind === "articles") return (await useCases.resolveArticlePath().execute({ language, slug: decoded })).kind === "live";
    if (kind === "sections") return (await sectionRepo().findBySlug(decoded)) !== null;
    if (kind === "tags") return (await tagRepo().findBySlug(decoded)) !== null;
    if (kind === "files") {
      const file = await storyFileRepo().findBySlug(decoded);
      return file !== null && file.props.status !== "draft";
    }
    return false;
  },
};
/** Redirect edits must reach proxy.ts's lookups; its in-memory cache keeps a minute (spec 04 §2.4). */
const redirectRevalidator = new NextPageRevalidator("immediate");

const siteDeployment = (): SiteDeployment => {
  const env = serverEnv();
  return { indexable: (env.VERCEL_ENV === undefined || env.VERCEL_ENV === "production") && env.SITE_INDEXING !== "off" };
};

// ─── Spec 09 · Readers and search ───────────────────────────────────────────────────
const contactMessageRepo = () => new PrismaContactMessageRepository(database());
/** No email provider yet (spec 09 §2.3): the dashboard badge is the alert. */
const staffAlerts: StaffAlerts = { newContactMessage: async () => undefined };
/** Tickets and reader IP keys use their own keys, derived from AUTH_ENCRYPTION_KEY: no new secret (spec 09 §2.0). */
const publicFormGuard = (): PublicFormGuard =>
  new PublicFormGuard(
    new PostgresRateLimiter(database(), clock),
    new HmacKeyedSigner(deriveAuthKey(serverEnv().AUTH_ENCRYPTION_KEY, "public-form-ticket")),
    new HmacKeyedSigner(deriveAuthKey(serverEnv().AUTH_ENCRYPTION_KEY, "reader-ip-hashing")),
    clock,
  );
// ─── Spec 10 · Proofread works ──────────────────────────────────────────────────────
const workRepo = () => new PrismaWorkRepository(database());
const reviewRepo = () => new PrismaReviewRepository(database());
const proofreadingRequestRepo = () => new PrismaProofreadingRequestRepository(database());
/** Covers go through the media module like article images; samples are readers' files (spec 10 §2.1). */
const workMedia = (): WorkMedia => ({
  async assertCoverUsable(mediaId) {
    await new AssertMediaUsable(mediaRepo()).execute({ mediaId, kind: "image" });
  },
  covers: (mediaIds) => articleMediaSummaries().summaries(mediaIds),
  recordCover: (workId, mediaIds) => articleMedia().recordUsage("work", workId, "cover", mediaIds),
  startSampleUpload: (input) => new StartPublicUpload(mediaUploadRepo(), fileStorage, ids, clock).execute(input),
  async completeSampleUpload(input) {
    try {
      return (await new CompletePublicUpload(mediaRepo(), mediaUploadRepo(), fileStorage, jobQueue(), clock).execute(input)).mediaId;
    } catch (error) {
      if (error instanceof ApplicationError && error.code.startsWith("MEDIA_")) throw new SampleUploadInvalidError();
      throw error;
    }
  },
  sampleFiles: (mediaIds) => new GetReaderFiles(mediaRepo()).execute(mediaIds),
  sampleDownload: (mediaId, fileName) => new CreateReaderFileDownload(mediaRepo(), fileStorage, clock).execute({ mediaId, fileName }),
  deleteSample: (mediaId) => new DeleteReaderFile(mediaRepo(), fileStorage).execute(mediaId),
});
/** The works page, About and the sitemap read the `works` tag; a change shows at once. */
const worksRevalidator = new NextPageRevalidator("immediate");
const worksRefresh: PublicWorksRefresh = { worksChanged: () => worksRevalidator.revalidate([CACHE_TAGS.works]) };
/** No email provider yet (spec 09 §2.3): the inbox badge is the alert. */
const requestAlerts: RequestAlerts = { newProofreadingRequest: async () => undefined };
const worksDeps = () => ({ works: workRepo(), reviews: reviewRepo(), media: workMedia(), refresh: worksRefresh, audit: audit(), tx: txRunner(), clock, ids });
const requestsDeps = () => ({ requests: proofreadingRequestRepo(), media: workMedia(), audit: audit(), tx: txRunner(), clock });

/** Every kind of reader data "Find and delete reader data" searches; phase 2 adds questions and subscribers. */
const readerDataProviders = () => [new ContactMessagesReaderData(contactMessageRepo()), new ProofreadingRequestsReaderData(proofreadingRequestRepo(), workMedia())];
/** Every inbox tab's unread count; phase 2 adds questions. */
const inboxCounters = () => [new ContactMessagesCounter(contactMessageRepo()), new ProofreadingRequestsCounter(proofreadingRequestRepo())];

const searchIndex = () => new PostgresSearchIndex(database());
const articleSearchSource = (): SearchableContentSource => {
  const articles = new ArticlesForSearch(database());
  return { kind: "article", changedSince: (since, limit) => articles.changedSince(since, limit), get: (id, language) => articles.get(id, language), listPublic: (language, after, limit) => articles.listPublic(language, after, limit) };
};
const storyFilesForSearch = () => new StoryFilesForSearch(storyFileRepo(), storyFileReader(), keyQuestionRepo(), new PrismaStoryFileChangeFeed(database()));
const storyFileSearchSource = (): SearchableContentSource => {
  const files = storyFilesForSearch();
  return { kind: "story_file", changedSince: (since, limit) => files.changedSince(since, limit), get: (id, language) => files.get(id, language), listPublic: (language, after, limit) => files.listPublic(language, after, limit) };
};
const searchSources = () => [articleSearchSource(), storyFileSearchSource()];
const searchIndexer = () => new IndexSearchDocument(searchSources(), searchIndex(), ids);
const searchSectionNames: SearchSectionNames = {
  names: async (language) => new Map((await useCases.listPublicSections().execute({ language })).map((section) => [section.id, language === "ar" ? section.nameAr : section.nameEn])),
};
const searchHitImages: SearchHitImages = {
  forIds: async (mediaIds, language) => {
    if (mediaIds.length === 0) return new Map();
    const summaries = await articleMediaSummaries().summaries(mediaIds);
    return new Map([...summaries].map(([id, media]) => [id, { url: media.url, width: media.width, height: media.height, alt: language === "ar" ? media.altAr : media.altEn }]));
  },
};
const storyFileSuggestions: StoryFileSuggestions = { active: (language, limit) => storyFilesForSearch().activeForSuggestions(language, limit) };
const searchQueryLog = () => new PrismaSearchQueryLog(database());
// Spec 11 · Analytics (phase 1 tracking)
const articleViewCounter = () => new PrismaArticleViewCounter(database());
const crawlerVisits = () => new PrismaCrawlerVisits(database());
const reportCache = () => new PrismaReportCache(database());
/** The crawler policy for proxy.ts, read at most every 5 minutes per server instance (spec 11 §2.4). */
// A failed read refuses nobody until the next try.
const rememberedCrawlerPolicy = createRememberedValue<CrawlerPolicyView>(() => new GetAiCrawlerPolicy(settingsRepo()).execute(), { ttlMs: 5 * 60_000, fallback: { bots: {}, extraRules: [] } });
const analyticsCrawlerPolicy: AiCrawlerPolicySource = { policy: rememberedCrawlerPolicy };

// Spec 11 · Analytics (phase 1 screens): every Google read goes through report_cache (T-GA-03).
const googleClient = () => new GoogleClient(serverEnv().GOOGLE_API_BASE_URL ? googleHostsAt(serverEnv().GOOGLE_API_BASE_URL!) : GOOGLE_HOSTS);
const googleAccess = (): GoogleAccess => ({
  credentials: async () => {
    const found = await getGoogleCredentials().execute();
    return found ? { credentials: found.credentials, propertyId: found.ids.propertyId, searchConsoleSite: found.ids.searchConsoleSite } : null;
  },
  recordSync: (at) => new RecordGoogleSync(siteStatusStore()).execute(at),
});
const followerCounts = () => new PrismaFollowerCounts(database(), () => ids.newId());
const reportDeps = (): ReportDeps => ({
  clock,
  google: new CachedGoogleRead(googleAccess(), reportCache(), clock),
  ga4: new FetchGa4Reports(googleClient()),
  searchConsole: new FetchSearchConsoleReports(googleClient()),
  content: new PrismaAnalyticsContent(database()),
  views: articleViewCounter(),
  followers: followerCounts(),
  crawlers: new PrismaCrawlerReports(database()),
  referrers: { list: async () => (await new GetAiCrawlerPolicy(settingsRepo()).execute()).aiAssistantReferrers },
});
const reportUseCases = (): ReportUseCases => {
  const deps = reportDeps();
  return {
    overview: new GetOverview(deps),
    traffic: new GetTraffic(deps),
    sources: new GetSources(deps),
    audience: new GetAudience(deps),
    content: new GetContentTable(deps),
    article: new GetArticleReport(deps),
    compare: new GetCompare(deps),
    brief: new GetBriefReport(deps),
    actions: new GetReaderActions(deps),
    publishing: new GetPublishingActivity(deps),
    search: new GetSearchReport(deps),
    aiTraffic: new GetAiTraffic(deps),
    crawlers: new GetCrawlerActivity(deps),
  };
};

export const useCases = {
  checkHealth: (): CheckHealth => new CheckHealth(new PrismaDatabaseHealth(database()), clock, serverEnv().APP_VERSION),
  signIn: (): SignIn =>
    new SignIn(staff(), sessions(), hasher, tokens, new PostgresRateLimiter(database(), clock), audit(), ids, clock),
  signOut: (): SignOut => new SignOut(sessions(), tokens, clock),
  getCurrentActor: (): GetCurrentActor => new GetCurrentActor(sessionLoader(), sessions()),
  changePassword: (): ChangePassword => new ChangePassword(sessionLoader(), staff(), sessions(), hasher, audit(), clock),
  startTwoFactorSetup: (): StartTwoFactorSetup => new StartTwoFactorSetup(sessionLoader(), staff(), totp, secretBox()),
  confirmTwoFactorSetup: (): ConfirmTwoFactorSetup =>
    new ConfirmTwoFactorSetup(sessionLoader(), staff(), sessions(), totp, secretBox(), backupCodes(), codeHasher(), audit(), clock),
  verifyTwoFactor: (): VerifyTwoFactor =>
    new VerifyTwoFactor(sessionLoader(), staff(), sessions(), totp, secretBox(), backupCodes(), codeHasher(), audit(), clock),
  updateMyPreferences: (): UpdateMyPreferences => new UpdateMyPreferences(sessionLoader(), staff()),
  listMySessions: (): ListMySessions => new ListMySessions(sessionLoader(), sessions()),
  revokeSession: (): RevokeSession => new RevokeSession(sessionLoader(), sessions()),
  revokeOtherSessions: (): RevokeOtherSessions => new RevokeOtherSessions(sessionLoader(), sessions()),
  regenerateBackupCodes: (): RegenerateBackupCodes =>
    new RegenerateBackupCodes(sessionLoader(), staff(), totp, secretBox(), backupCodes(), codeHasher(), audit()),
  listStaff: (): ListStaff => new ListStaff(staff()),
  listStaffRoles: (): ListStaffRoles => new ListStaffRoles(staff()),
  createStaffMember: (): CreateStaffMember => new CreateStaffMember(staff(), hasher, audit(), ids, clock),
  getStaffMember: (): GetStaffMember => new GetStaffMember(staff()),
  updateStaffMember: (): UpdateStaffMember => new UpdateStaffMember(staff(), audit(), clock),
  resetStaffPassword: (): ResetStaffPassword => new ResetStaffPassword(staff(), sessions(), hasher, audit(), clock),
  resetStaffTwoFactor: (): ResetStaffTwoFactor => new ResetStaffTwoFactor(staff(), sessions(), backupCodes(), audit(), clock),
  suspendStaffMember: (): SuspendStaffMember => new SuspendStaffMember(staff(), sessions(), audit(), clock),
  reactivateStaffMember: (): ReactivateStaffMember => new ReactivateStaffMember(staff(), audit()),
  removeStaffMember: (): RemoveStaffMember => new RemoveStaffMember(staff(), sessions(), audit(), clock),
  getStaffActivity: (): GetStaffActivity => new GetStaffActivity(staff()),
  getStaffSignIns: (): GetStaffSignIns => new GetStaffSignIns(staff(), sessions()),
  listPermissions: (): ListPermissions => new ListPermissions(),
  listRoles: (): ListRoles => new ListRoles(roles()),
  getRole: (): GetRole => new GetRole(roles()),
  createRole: (): CreateRole => new CreateRole(roles(), ids, audit()),
  updateRole: (): UpdateRole => new UpdateRole(roles(), audit()),
  deleteRole: (): DeleteRole => new DeleteRole(roles(), audit()),
  expireStaffAccess: (): ExpireStaffAccess => new ExpireStaffAccess(staff(), sessions(), audit(), clock),
  cleanExpiredSessions: (): CleanExpiredSessions => new CleanExpiredSessions(sessions(), new PostgresRateLimiter(database(), clock), clock),
  startUpload: (): StartUpload => new StartUpload(mediaUploadRepo(), fileStorage, ids, clock),
  completeUpload: (): CompleteUpload =>
    new CompleteUpload(
      mediaRepo(),
      mediaUploadRepo(),
      fileStorage,
      jobQueue(),
      txRunner(),
      clock,
      serverEnv().NEXT_PUBLIC_MEDIA_URL,
    ),
  listMedia: (): ListMedia => new ListMedia(mediaRepo(), serverEnv().NEXT_PUBLIC_MEDIA_URL),
  getMedia: (): GetMedia => new GetMedia(mediaRepo(), ownerLabels, serverEnv().NEXT_PUBLIC_MEDIA_URL, processingTimeout()),
  updateMediaDetails: (): UpdateMediaDetails =>
    new UpdateMediaDetails(mediaRepo(), clock, serverEnv().NEXT_PUBLIC_MEDIA_URL),
  deleteMedia: (): DeleteMedia => new DeleteMedia(mediaRepo(), fileStorage),
  recordMediaUsage: (): RecordMediaUsage => new RecordMediaUsage(mediaRepo(), txRunner()),
  assertMediaUsable: (): AssertMediaUsable => new AssertMediaUsable(mediaRepo()),
  createPrivateLink: (): CreatePrivateLink => new CreatePrivateLink(mediaRepo(), fileStorage, clock),
  assertSectionExists: (): AssertSectionExists => new AssertSectionExists(sectionRepo()),
  resolveTags: (): ResolveTags => new ResolveTags(tagRepo()),
  getSectionBySlug: (): GetSectionBySlug => new GetSectionBySlug(sectionRepo()),
  getTagBySlug: (): GetTagBySlug => new GetTagBySlug(tagRepo()),
  listPublicSections: (): ListPublicSections => new ListPublicSections(sectionRepo(), articleTaxonomyUsage),
  findRedirect: (): FindRedirect => new FindRedirect(redirectRepo()),
  addSlugRedirect,
  isSlugReserved,
  // Story files, public reads (spec 05 §4); cached by tag in public-story-files.ts.
  listPublicStoryFiles: (): ListPublicStoryFiles => new ListPublicStoryFiles(storyFileRepo(), storyFileReader(), storyFileMedia()),
  listActiveStoryFiles: (): ListActiveStoryFiles => new ListActiveStoryFiles(storyFileRepo(), storyFileReader(), storyFileMedia()),
  listStoryFileSitemapEntries: (): ListStoryFileSitemapEntries => new ListStoryFileSitemapEntries(storyFileRepo(), storyFileReader()),
  getPublicStoryFile: (): GetPublicStoryFile => new GetPublicStoryFile(storyFileRepo(), keyQuestionRepo(), storyFileReader(), storyFileMedia(), storyFileRedirects()),
  listStoryFileArticleIds: (): ListStoryFileArticleIds => new ListStoryFileArticleIds(storyFileReader(), storyFileRepo()),
  getArticleStoryFileContext: (): GetArticleStoryFileContext => new GetArticleStoryFileContext(storyFileRepo(), storyFileReader()),
  listStoryFiles: (): ListStoryFilesForDashboard => new ListStoryFilesForDashboard(storyFileRepo(), storyFileReader(), storyFileMedia()),
  storyFileOptions: (): ListStoryFileOptions => new ListStoryFileOptions(storyFileRepo()),
  createStoryFile: (): CreateStoryFile =>
    new CreateStoryFile(storyFileRepo(), storyFileRedirects(), storyFileMedia(), storyFileEditor(), audit(), txRunner(), clock, ids),
  getStoryFile: (): GetStoryFileForEditing => new GetStoryFileForEditing(storyFileRepo(), storyFileEditor()),
  updateStoryFile: (): UpdateStoryFile => new UpdateStoryFile(storyFileRepo(), storyFileMedia(), storyFileEditor(), afterFileChange(), audit(), txRunner(), clock),
  changeStoryFileSlug: (): ChangeStoryFileSlug =>
    new ChangeStoryFileSlug(storyFileRepo(), storyFileRedirects(), storyFileReader(), storyFileEditor(), afterFileChange(), audit(), txRunner(), clock),
  checkStoryFileSlug: (): CheckStoryFileSlug => new CheckStoryFileSlug(storyFileRepo(), storyFileRedirects()),
  makeStoryFilePublic: (): MakeStoryFilePublic => new MakeStoryFilePublic(...fileStatusDeps()),
  closeStoryFile: (): CloseStoryFile => new CloseStoryFile(...fileStatusDeps()),
  reopenStoryFile: (): ReopenStoryFile => new ReopenStoryFile(...fileStatusDeps()),
  retryStoryFileRefresh: (): RetryStoryFileRefresh => new RetryStoryFileRefresh(storyFileRepo(), storyFileEditor(), afterFileChange()),
  deleteStoryFile: (): DeleteStoryFile => new DeleteStoryFile(storyFileRepo(), linkedArticles(), storyFileMedia(), audit(), txRunner()),
  listBriefs: (): ListBriefs => new ListBriefs(briefRepo(), publishDueBriefs(), clock),
  createBrief: (): CreateBrief => new CreateBrief(briefRepo(), briefViews(), audit(), txRunner(), clock, ids),
  getBrief: (): GetBrief => new GetBrief(briefRepo(), publishDueBriefs(), briefViews(), clock),
  saveBrief: (): SaveBrief => new SaveBrief(briefRepo(), briefArticles(), briefMedia(), briefViews(), afterBriefChange(), audit(), txRunner(), clock),
  deleteBrief: (): DeleteBrief => new DeleteBrief(briefRepo(), briefMedia(), afterBriefChange(), audit(), txRunner(), clock),
  scheduleBrief: (): ScheduleBrief => new ScheduleBrief(briefRepo(), briefChecklist(), briefSettings(), briefViews(), afterBriefChange(), audit(), txRunner(), clock),
  cancelBriefSchedule: (): CancelBriefSchedule => new CancelBriefSchedule(briefRepo(), briefViews(), afterBriefChange(), audit(), txRunner(), clock),
  publishBrief: (): PublishBrief => new PublishBrief(briefRepo(), briefChecklist(), briefViews(), afterBriefChange(), audit(), txRunner(), clock),
  unpublishBrief: (): UnpublishBrief => new UnpublishBrief(briefRepo(), briefViews(), afterBriefChange(), audit(), txRunner(), clock),
  searchBriefArticles: (): SearchBriefArticles => new SearchBriefArticles(briefArticles()),
  publishDueBriefs: (): PublishDueBriefs => publishDueBriefs(),
  getPublicBrief: (): GetPublicBrief => new GetPublicBrief(briefRepo(), briefArticles(), briefMedia(), briefSettings(), clock),
  getHomeBrief: (): GetHomeBrief => new GetHomeBrief(briefRepo(), briefMedia(), clock),
  listPublicBriefs: (): ListPublicBriefs => new ListPublicBriefs(briefRepo(), clock),
  listBriefSitemapEntries: (): ListBriefSitemapEntries => new ListBriefSitemapEntries(briefRepo(), clock),
  getLeadStoryPins: (): GetLeadStoryPins => new GetLeadStoryPins(homePinRepo(), liveArticles(), clock),
  pinLeadStory: (): PinLeadStory => new PinLeadStory(homePinRepo(), liveArticles(), leadStoryRevalidator, audit(), txRunner(), clock),
  removeLeadStoryPin: (): RemoveLeadStoryPin => new RemoveLeadStoryPin(homePinRepo(), leadStoryRevalidator, audit(), txRunner()),
  searchLeadStoryArticles: (): SearchLeadStoryArticles => new SearchLeadStoryArticles(liveArticles()),
  getPublicLeadStory: (): GetPublicLeadStory => new GetPublicLeadStory(homePinRepo(), liveArticles(), clock),
  // Breaking changes refresh no page: the public banner is only CDN-cached for 15 seconds (spec 06 §7).
  getCurrentBreaking: (): GetCurrentBreaking => new GetCurrentBreaking(breakingAlertRepo(), breakingViews(), clock),
  listBreakingHistory: (): ListBreakingHistory => new ListBreakingHistory(breakingAlertRepo(), breakingViews(), clock),
  showBreaking: (): ShowBreaking => new ShowBreaking(breakingAlertRepo(), liveArticles(), liveCoverageLookup(), breakingViews(), audit(), txRunner(), ids, clock),
  changeBreaking: (): ChangeBreaking => new ChangeBreaking(breakingAlertRepo(), liveCoverageLookup(), breakingViews(), audit(), txRunner(), clock),
  hideBreaking: (): HideBreaking => new HideBreaking(breakingAlertRepo(), breakingViews(), audit(), txRunner(), clock),
  searchBreakingArticles: (): SearchBreakingArticles => new SearchBreakingArticles(liveArticles()),
  getPublicBreaking: (): GetPublicBreaking => new GetPublicBreaking(breakingAlertRepo(), breakingViews(), clock),
  listLiveCoverages: (): ListLiveCoverages => new ListLiveCoverages(liveCoverageRepo()),
  startLiveCoverage: (): StartLiveCoverage =>
    new StartLiveCoverage(liveCoverageRepo(), breakingAlertRepo(), liveArticles(), liveRevalidator, indexNow(), audit(), txRunner(), ids, clock, serverEnv().NEXT_PUBLIC_SITE_URL),
  getLiveCoverage: (): GetLiveCoverage => new GetLiveCoverage(liveCoverageRepo(), liveMedia()),
  updateLiveCoverage: (): UpdateLiveCoverage => new UpdateLiveCoverage(liveCoverageRepo(), liveRevalidator, audit(), txRunner(), clock),
  endLiveCoverage: (): EndLiveCoverage => new EndLiveCoverage(liveCoverageRepo(), breakingAlertRepo(), liveRevalidator, audit(), txRunner(), clock),
  postLiveUpdate: (): PostLiveUpdate => new PostLiveUpdate(liveUpdateDeps(), new NoLiveNotifications(), ids),
  editLiveUpdate: (): EditLiveUpdate => new EditLiveUpdate(liveUpdateDeps()),
  deleteLiveUpdate: (): DeleteLiveUpdate => new DeleteLiveUpdate(liveUpdateDeps()),
  getPublicLiveCoverage: (): GetPublicLiveCoverage => new GetPublicLiveCoverage(liveCoverageRepo(), liveMedia(), liveArticles()),
  listLiveSitemapEntries: (): ListLiveSitemapEntries => new ListLiveSitemapEntries(liveCoverageRepo()),
  addTimelineEvent: (): AddTimelineEvent => new AddTimelineEvent(ids, ...timelineDeps()),
  updateTimelineEvent: (): UpdateTimelineEvent => new UpdateTimelineEvent(...timelineDeps()),
  moveTimelineEvent: (): MoveTimelineEvent => new MoveTimelineEvent(...timelineDeps()),
  deleteTimelineEvent: (): DeleteTimelineEvent => new DeleteTimelineEvent(...timelineDeps()),
  addKeyQuestion: (): AddKeyQuestion => new AddKeyQuestion(ids, ...questionDeps()),
  updateKeyQuestion: (): UpdateKeyQuestion => new UpdateKeyQuestion(...questionDeps()),
  reorderKeyQuestions: (): ReorderKeyQuestions => new ReorderKeyQuestions(...questionDeps()),
  deleteKeyQuestion: (): DeleteKeyQuestion => new DeleteKeyQuestion(...questionDeps()),
  listSections: (): ListSections => new ListSections(sectionRepo(), articleTaxonomyUsage),
  getSection: (): GetSection => new GetSection(sectionRepo(), articleTaxonomyUsage),
  createSection: (): CreateSection =>
    new CreateSection(sectionRepo(), taxonomyRedirects(), articleTaxonomyUsage, audit(), txRunner(), pageRevalidator, clock, ids),
  updateSection: (): UpdateSection =>
    new UpdateSection(sectionRepo(), taxonomyRedirects(), articleTaxonomyUsage, audit(), txRunner(), pageRevalidator, clock),
  reorderSections: (): ReorderSections => new ReorderSections(sectionRepo(), articleTaxonomyUsage, audit(), txRunner(), pageRevalidator, clock),
  deleteSection: (): DeleteSection => new DeleteSection(sectionRepo(), articleTaxonomyUsage, audit(), txRunner(), pageRevalidator, clock),
  listTags: (): ListTags => new ListTags(tagRepo(), articleTaxonomyUsage),
  suggestTags: (): SuggestTags => new SuggestTags(tagRepo(), articleTaxonomyUsage),
  getTag: (): GetTag => new GetTag(tagRepo(), articleTaxonomyUsage),
  createTag: (): CreateTag => new CreateTag(tagRepo(), taxonomyRedirects(), audit(), txRunner(), clock, ids),
  updateTag: (): UpdateTag => new UpdateTag(tagRepo(), taxonomyRedirects(), articleTaxonomyUsage, audit(), txRunner(), pageRevalidator, clock),
  deleteTag: (): DeleteTag => new DeleteTag(tagRepo(), articleTaxonomyUsage, audit(), txRunner(), pageRevalidator, clock),
  mergeTags: (): MergeTags => new MergeTags(tagRepo(), taxonomyRedirects(), articleTaxonomyUsage, audit(), txRunner(), pageRevalidator, clock),
  moveArticlesAndDeleteSection: (): MoveArticlesAndDeleteSection =>
    new MoveArticlesAndDeleteSection(sectionRepo(), taxonomyRedirects(), articleTaxonomyUsage, audit(), txRunner(), pageRevalidator, clock),
  checkSlug: (): CheckSlug => new CheckSlug(sectionRepo(), tagRepo(), taxonomyRedirects()),
  listArticles: (): ListArticles => new ListArticles(articleRepo(), new ArticleViewsFromCounter(articleViewCounter(), clock)),
  createArticle: (): CreateArticle => new CreateArticle(articleRepo(), articleTaxonomy(), articleEditor(), audit(), txRunner(), ids, clock),
  getArticleForEditing: (): GetArticleForEditing => new GetArticleForEditing(articleRepo(), articleEditor()),
  updateArticleSettings: (): UpdateArticleSettings =>
    new UpdateArticleSettings(articleRepo(), articleTaxonomy(), articleMedia(), articleEditor(), audit(), txRunner(), clock, articleStoryFiles(), afterPublicChange(), breakingAnnouncements()),
  saveWorkingCopy: (): SaveWorkingCopy => new SaveWorkingCopy(articleRepo(), articleMedia(), articleEditor(), txRunner(), clock),
  holdEditLock: (): HoldEditLock => new HoldEditLock(articleRepo(), clock),
  releaseEditLock: (): ReleaseEditLock => new ReleaseEditLock(articleRepo()),
  saveVersion: (): SaveVersion => new SaveVersion(articleRepo(), revisionRepo(), audit(), txRunner(), ids, clock),
  changeSlug: (): ChangeSlug =>
    new ChangeSlug(articleRepo(), articleSlugs(), articleRedirects(), articleEditor(), afterPublicChange(), audit(), txRunner(), clock),
  checkArticleSlug: (): CheckArticleSlug => new CheckArticleSlug(articleRepo(), articleSlugs()),
  listChecklistQuestions: (): ListChecklistQuestions => new ListChecklistQuestions(checklistRepo()),
  publishTranslation: (): PublishTranslation =>
    new PublishTranslation(articleRepo(), revisionRepo(), publishGate(), articleEditor(), afterPublicChange(), breakingAnnouncements(), audit(), txRunner(), ids, clock),
  publishChanges: (): PublishChanges =>
    new PublishChanges(articleRepo(), revisionRepo(), correctionRepo(), publishGate(), articleEditor(), afterPublicChange(), audit(), txRunner(), ids, clock),
  unpublishTranslation: (): UnpublishTranslation => new UnpublishTranslation(articleRepo(), articleEditor(), afterPublicChange(), audit(), txRunner(), clock, breakingAnnouncements()),
  markTranslationUpToDate: (): MarkTranslationUpToDate => new MarkTranslationUpToDate(articleRepo(), articleEditor(), clock),
  listRevisions: (): ListRevisions => new ListRevisions(articleRepo(), revisionRepo()),
  getRevision: (): GetRevision => new GetRevision(articleRepo(), revisionRepo()),
  restoreRevision: (): RestoreRevision => new RestoreRevision(articleRepo(), revisionRepo(), articleEditor(), audit(), txRunner(), ids, clock),
  rewordCorrection: (): RewordCorrection => new RewordCorrection(articleRepo(), correctionRepo(), afterPublicChange(), audit(), txRunner()),
  duplicateArticle: (): DuplicateArticle => new DuplicateArticle(articleRepo(), articleEditor(), articleMedia(), audit(), txRunner(), ids, clock, articleStoryFiles()),
  addTranslation: (): AddTranslation => new AddTranslation(articleRepo(), articleEditor(), audit(), txRunner(), ids, clock),
  listRelatedArticles: (): ListRelatedArticles => new ListRelatedArticles(articleRepo(), new ListPublishedArticles(articleRepo(), articleMediaSummaries())),
  archiveArticle: (): ArchiveArticle => new ArchiveArticle(articleRepo(), articleEditor(), afterPublicChange(), audit(), txRunner(), clock, breakingAnnouncements()),
  listPublishedArticles: (): ListPublishedArticles => new ListPublishedArticles(articleRepo(), articleMediaSummaries()),
  getPublishedArticle: (): GetPublishedArticle => new GetPublishedArticle(articleRepo(), revisionRepo(), readableArticle()),
  submitForReview: (): SubmitForReview => new SubmitForReview(articleRepo(), revisionRepo(), articleEditor(), audit(), txRunner(), ids, clock),
  withdrawFromReview: (): WithdrawFromReview => new WithdrawFromReview(transitionDeps()),
  rejectTranslation: (): RejectTranslation => new RejectTranslation(transitionDeps()),
  cancelSchedule: (): CancelSchedule => new CancelSchedule(transitionDeps()),
  scheduleTranslation: (): ScheduleTranslation => new ScheduleTranslation(articleRepo(), revisionRepo(), publishGate(), articleEditor(), audit(), txRunner(), ids, clock),
  publishDueArticles: (): PublishDueArticles => new PublishDueArticles(articleRepo(), afterPublicChange(), breakingAnnouncements(), audit(), txRunner(), clock),
  createPreviewLink: (): CreatePreviewLink =>
    new CreatePreviewLink(articleRepo(), previewLinkRepo(), previewTokens, audit(), ids, clock, serverEnv().NEXT_PUBLIC_SITE_URL),
  listPreviewLinks: (): ListPreviewLinks => new ListPreviewLinks(articleRepo(), previewLinkRepo(), clock),
  revokePreviewLink: (): RevokePreviewLink => new RevokePreviewLink(articleRepo(), previewLinkRepo()),
  getPreview: (): GetPreview => new GetPreview(articleRepo(), previewLinkRepo(), previewTokens, readableArticle(), clock),
  quickPublish: (): QuickPublish =>
    new QuickPublish(articleRepo(), revisionRepo(), articleTaxonomy(), articleMedia(), articleSlugs(), articleRedirects(), publishGate(), articleEditor(), afterPublicChange(), breakingAnnouncements(), audit(), txRunner(), ids, clock),
  listSectionOptions: (): ListSectionOptions => new ListSectionOptions(articleTaxonomy()),
  getShareText: (): GetShareText => new GetShareText(articleRepo(), revisionRepo(), serverEnv().NEXT_PUBLIC_SITE_URL),
  setCardLine: (): SetCardLine => new SetCardLine(articleRepo(), afterPublicChange(), clock),
  renderShareCard: (): RenderShareCard => new RenderShareCard(articleRepo(), revisionRepo(), staffNames(), cardRenderer, serverEnv().NEXT_PUBLIC_SITE_URL, articleStoryFiles()),
  replaceChecklistQuestions: (): ReplaceChecklistQuestions => new ReplaceChecklistQuestions(checklistRepo(), audit(), txRunner()),
  resolveArticlePath: (): ResolveArticlePath => new ResolveArticlePath(articleRepo(), articleRedirects()),
  listSettingsGroups: (): ListSettingsGroups => new ListSettingsGroups(settingsRepo(), settingsStaffNames()),
  getSettingsGroup: (): GetSettingsGroup => new GetSettingsGroup(settingsReader()),
  saveSettingsGroup: (): SaveSettingsGroup => new SaveSettingsGroup(settingsReader(), settingsWriter()),
  listSettingsHistory: (): ListSettingsHistory => new ListSettingsHistory(settingChangeRepo(), settingsStaffNames(), pageRevisionRepo()),
  getSettingsHistoryEntry: (): GetSettingsHistoryEntry => new GetSettingsHistoryEntry(settingChangeRepo(), settingsStaffNames()),
  restoreSettingsChange: (): RestoreSettingsChange => new RestoreSettingsChange(settingChangeRepo(), settingsReader(), settingsWriter()),
  getSiteStatus: (): GetSiteStatus => new GetSiteStatus(siteDeployment(), settingsRepo(), new GetGoogleConnectionStatus(googleVault(), siteStatusStore())),
  getGoogleConnection: (): GetGoogleConnection => getGoogleConnection(),
  saveGoogleKey: (): SaveGoogleKey =>
    new SaveGoogleKey(settingsRepo(), new PrismaSiteSecretStore(database()), googleVault(), new NodeServiceAccountKeys(), googleCheck(), siteStatusStore(), audit(), txRunner(), clock, getGoogleConnection()),
  deleteGoogleKey: (): DeleteGoogleKey => new DeleteGoogleKey(new PrismaSiteSecretStore(database()), googleVault(), siteStatusStore(), audit(), txRunner()),
  testGoogleConnection: (): TestGoogleConnection => new TestGoogleConnection(settingsRepo(), googleVault(), googleCheck(), siteStatusStore()),
  /** Spec 11's analytics sync: the opened key and the ids, server only. */
  getGoogleCredentials: (): GetGoogleCredentials => getGoogleCredentials(),
  getGoogleConnectionStatus: (): GetGoogleConnectionStatus => new GetGoogleConnectionStatus(googleVault(), siteStatusStore()),
  getSeoDefaults: (): GetSeoDefaults => new GetSeoDefaults(settingsRepo(), settingsMedia(), siteDeployment(), serverEnv().NEXT_PUBLIC_SITE_URL),
  getPublisherProfile: (): GetPublisherProfile => new GetPublisherProfile(settingsRepo(), settingsMedia(), journalistProfile(), serverEnv().NEXT_PUBLIC_SITE_URL, listPublishedPages()),
  getRobotsTxt: (): GetRobotsTxt => getRobotsTxt(),
  getAiCrawlerCheck: (): GetAiCrawlerCheck => new GetAiCrawlerCheck(siteStatusStore()),
  checkAiCrawlerAccess: (): CheckAiCrawlerAccess =>
    new CheckAiCrawlerAccess(settingsRepo(), getRobotsTxt(), new FetchCrawlerProbe(), siteStatusStore(), clock, serverEnv().NEXT_PUBLIC_SITE_URL),
  getLlmsTxt: (): GetLlmsTxt => new GetLlmsTxt(settingsRepo(), journalistProfile(), serverEnv().NEXT_PUBLIC_SITE_URL, listPublishedPages()),
  listSitemapIndex: (): ListSitemapIndex => new ListSitemapIndex(serverEnv().NEXT_PUBLIC_SITE_URL),
  listStaticSitemapEntries: (): ListStaticSitemapEntries => new ListStaticSitemapEntries(listPublishedPages()),
  getIndexNowKey: (): GetIndexNowKey => getIndexNowKey(),
  submitSitemaps: (): SubmitSitemaps => new SubmitSitemaps(sitemapJobs(), clock),
  getSitemapStatus: (): GetSitemapStatus => new GetSitemapStatus(siteStatusStore()),
  listRedirects: (): ListRedirects => new ListRedirects(redirectRepo()),
  addManualRedirect: (): AddManualRedirect => new AddManualRedirect(redirectRepo(), livePages, redirectRevalidator, audit(), txRunner(), ids),
  updateRedirect: (): UpdateRedirect => new UpdateRedirect(redirectRepo(), redirectRevalidator, audit(), txRunner()),
  deleteRedirect: (): DeleteRedirect => new DeleteRedirect(redirectRepo(), redirectRevalidator, audit(), txRunner()),
  getAboutPage: (): GetAboutPage => new GetAboutPage(settingsRepo(), settingsMedia()),
  /** Cards for the About page's selected articles, in the given order, published in the language only. */
  listArticleCards: () => ({
    async execute(input: { language: "ar" | "en"; articleIds: readonly string[] }) {
      const facts = await articleFacts().facts(input.articleIds);
      return input.articleIds.flatMap((id) => {
        const article = facts.get(id);
        const translation = article?.translations.find((candidate) => candidate.language === input.language);
        if (!article || article.archived || !article.slug || !article.type || !translation?.published || !translation.title || !translation.firstPublishedAt) return [];
        return [{ id, slug: article.slug, title: translation.title, type: article.type, publishedAt: translation.firstPublishedAt }];
      });
    },
  }),
  getSiteFrame: (): GetSiteFrame => new GetSiteFrame(new GetSiteIdentity(settingsRepo()), settingsRepo(), settingsMedia(), menuSections(), clock, listPublishedPages()),
  listPages: (): ListPages => new ListPages(pageRepo()),
  getPage: (): GetPage => new GetPage(pageRepo(), pageRevisionRepo()),
  createPage: (): CreatePage => new CreatePage(...pageCommandDeps()),
  updatePageDraft: (): UpdatePageDraft => new UpdatePageDraft(...pageCommandDeps()),
  publishPage: (): PublishPage => new PublishPage(...pageCommandDeps()),
  unpublishPage: (): UnpublishPage => new UnpublishPage(...pageCommandDeps()),
  deletePage: (): DeletePage => new DeletePage(...pageCommandDeps()),
  listPageRevisions: (): ListPageRevisions => new ListPageRevisions(pageRepo(), pageRevisionRepo()),
  restorePageRevision: (): RestorePageRevision => new RestorePageRevision(...pageCommandDeps()),
  getPublishedPage: (): GetPublishedPage => new GetPublishedPage(pageRepo()),
  listPublishedPages: (): ListPublishedPages => listPublishedPages(),
  getCorrectionsLog: (): GetCorrectionsLog => new GetCorrectionsLog(correctionsLog),
  listImageCredits: (): ListImageCredits => new ListImageCredits(imageCredits),
  getHomeLayout: (): GetHomeLayout => new GetHomeLayout(settingsRepo()),
  getSharingDefaults: (): GetSharingDefaults => new GetSharingDefaults(settingsRepo()),
  getDefaultLanguage: (): GetDefaultLanguage => new GetDefaultLanguage(new GetSiteIdentity(settingsRepo())),
  // Spec 09 · Readers (phase 1)
  publicFormGuard,
  sendContactMessage: (): SendContactMessage => new SendContactMessage(publicFormGuard(), contactMessageRepo(), staffAlerts, clock, ids),
  getInboxCounts: (): GetInboxCounts => new GetInboxCounts(inboxCounters()),
  listContactMessages: (): ListContactMessages => new ListContactMessages(contactMessageRepo()),
  getContactMessage: (): GetContactMessage => new GetContactMessage(contactMessageRepo()),
  updateContactMessage: (): UpdateContactMessage => new UpdateContactMessage(contactMessageRepo(), audit(), txRunner(), clock),
  bulkUpdateContactMessages: (): BulkUpdateContactMessages => new BulkUpdateContactMessages(contactMessageRepo(), audit(), txRunner(), clock),
  deleteContactMessage: (): DeleteContactMessage => new DeleteContactMessage(contactMessageRepo(), audit(), txRunner()),
  findReaderData: (): FindReaderData => new FindReaderData(readerDataProviders()),
  deleteReaderData: (): DeleteReaderData => new DeleteReaderData(readerDataProviders(), contactMessageRepo(), audit(), txRunner(), clock),
  purgeExpiredReaderData: (): PurgeExpiredReaderData => new PurgeExpiredReaderData(contactMessageRepo(), audit(), clock),
  // Spec 10 · Proofread works (phase 1)
  listWorks: (): ListWorks => new ListWorks(worksDeps()),
  getWork: (): GetWork => new GetWork(worksDeps()),
  createWork: (): CreateWork => new CreateWork(worksDeps()),
  updateWork: (): UpdateWork => new UpdateWork(worksDeps()),
  reorderWorks: (): ReorderWorks => new ReorderWorks(worksDeps()),
  deleteWork: (): DeleteWork => new DeleteWork(worksDeps()),
  listReviews: (): ListReviews => new ListReviews(worksDeps()),
  getReview: (): GetReview => new GetReview(worksDeps()),
  createReview: (): CreateReview => new CreateReview(worksDeps()),
  updateReview: (): UpdateReview => new UpdateReview(worksDeps()),
  setReviewDisplay: (): SetReviewDisplay => new SetReviewDisplay(worksDeps()),
  reorderReviews: (): ReorderReviews => new ReorderReviews(worksDeps()),
  deleteReview: (): DeleteReview => new DeleteReview(worksDeps()),
  listPublicWorks: (): ListPublicWorks => new ListPublicWorks(workRepo(), workMedia()),
  listAboutWorks: (): ListAboutWorks => new ListAboutWorks(workRepo(), workMedia()),
  listPublicReviews: (): ListPublicReviews => new ListPublicReviews(reviewRepo(), workRepo()),
  startSampleUpload: (): StartSampleUpload => new StartSampleUpload(publicFormGuard(), workMedia()),
  submitProofreadingRequest: (): SubmitProofreadingRequest => new SubmitProofreadingRequest(publicFormGuard(), proofreadingRequestRepo(), workMedia(), requestAlerts, txRunner(), clock, ids),
  listProofreadingRequests: (): ListProofreadingRequests => new ListProofreadingRequests(proofreadingRequestRepo()),
  getProofreadingRequest: (): GetProofreadingRequest => new GetProofreadingRequest(requestsDeps()),
  updateProofreadingRequest: (): UpdateProofreadingRequest => new UpdateProofreadingRequest(requestsDeps()),
  bulkUpdateProofreadingRequests: (): BulkUpdateProofreadingRequests => new BulkUpdateProofreadingRequests(requestsDeps()),
  deleteProofreadingRequest: (): DeleteProofreadingRequest => new DeleteProofreadingRequest(requestsDeps()),
  getSampleDownload: (): GetSampleDownload => new GetSampleDownload(requestsDeps()),
  purgeExpiredProofreadingRequests: (): PurgeExpiredProofreadingRequests =>
    new PurgeExpiredProofreadingRequests(proofreadingRequestRepo(), workMedia(), audit(), txRunner(), clock),
  // Spec 09 · Search (ADR 010)
  searchContent: (): SearchContent => new SearchContent(searchIndex(), searchSectionNames, searchHitImages, clock),
  recordSearch: (): RecordSearch => new RecordSearch(searchQueryLog(), ids, clock),
  storyFileSuggestions: (): StoryFileSuggestions => storyFileSuggestions,
  syncSearchIndex: (): SyncSearchIndex => new SyncSearchIndex(searchSources(), searchIndex(), searchIndexer(), clock),
  reindexSearch: (): ReindexSearch => new ReindexSearch(searchSources(), searchIndex(), searchIndexer()),
  // Spec 11 · Analytics (phase 1 tracking): the view counter, "Most read" and AI crawler visits.
  recordArticleView: (): RecordArticleView => new RecordArticleView(articleViewCounter(), new ArticlesForAnalytics(database()), clock),
  listMostRead: (): ListMostRead => new ListMostRead(articleViewCounter(), clock),
  decideCrawlerAccess: (): DecideCrawlerAccess => new DecideCrawlerAccess(analyticsCrawlerPolicy),
  recordCrawlerVisit: (): RecordCrawlerVisit => new RecordCrawlerVisit(crawlerVisits(), reportCache(), clock),
  getOverview: (): GetOverview => reportUseCases().overview,
  getTraffic: (): GetTraffic => reportUseCases().traffic,
  getSources: (): GetSources => reportUseCases().sources,
  getAudience: (): GetAudience => reportUseCases().audience,
  getContentTable: (): GetContentTable => reportUseCases().content,
  getArticleReport: (): GetArticleReport => reportUseCases().article,
  getCompare: (): GetCompare => reportUseCases().compare,
  getBriefReport: (): GetBriefReport => reportUseCases().brief,
  getReaderActions: (): GetReaderActions => reportUseCases().actions,
  getPublishingActivity: (): GetPublishingActivity => reportUseCases().publishing,
  getSearchReport: (): GetSearchReport => reportUseCases().search,
  getAiTraffic: (): GetAiTraffic => reportUseCases().aiTraffic,
  getCrawlerActivity: (): GetCrawlerActivity => reportUseCases().crawlers,
  getRealtime: (): GetRealtime => new GetRealtime(reportDeps()),
  getAnalyticsHomeCard: (): GetAnalyticsHomeCard => {
    const deps = reportDeps();
    return new GetAnalyticsHomeCard(new GetOverview(deps), deps);
  },
  exportReportCsv: (): ExportReportCsv => new ExportReportCsv(reportUseCases()),
  listFollowerCounts: (): ListFollowerCounts => new ListFollowerCounts(followerCounts(), clock),
  saveFollowerCounts: (): SaveFollowerCounts => new SaveFollowerCounts(followerCounts(), audit(), clock),
  updateFollowerCount: (): UpdateFollowerCount => new UpdateFollowerCount(followerCounts(), audit()),
  getFollowerCount: (): GetFollowerCount => new GetFollowerCount(followerCounts()),
  deleteFollowerCount: (): DeleteFollowerCount => new DeleteFollowerCount(followerCounts(), audit()),
};

/**
 * Jobs Vercel Cron runs once a night (GET /api/cron/nightly), in place of the worker's schedules.
 * On the VPS the worker schedules the same jobs itself.
 */
export const nightlyJobs = {
  expireStaffAccess: () => useCases.expireStaffAccess().execute(),
  cleanExpiredSessions: () => useCases.cleanExpiredSessions().execute(),
  cleanAbandonedUploads: () => new CleanAbandonedUploads(mediaUploadRepo(), fileStorage, clock).execute(),
  failStuckMedia: () => new FailStuckMedia(mediaRepo(), clock, INLINE_PROCESSING_TIMEOUT_MS).execute(),
  // Spec 03 §2.3: the safety sweep; the external cron calls /api/cron/publish-due every minute.
  publishDueArticles: () => useCases.publishDueArticles().execute(),
  // Spec 06 §2.7 B: the same safety sweep for scheduled briefs.
  publishDueBriefs: () => useCases.publishDueBriefs().execute(),
  cleanPreviewLinks: () => previewLinkRepo().deleteExpiredBefore(new Date(clock.now().getTime() - 7 * 24 * 60 * 60 * 1000)),
  // Spec 09 §7: reader data retention and the 13-month search log.
  purgeReaderData: async () => ({
    ...(await useCases.purgeExpiredReaderData().execute()),
    // Spec 10 §2.5: proofreading requests and their samples.
    ...(await useCases.purgeExpiredProofreadingRequests().execute()),
    ...(await new PurgeOldSearchQueries(searchQueryLog(), clock).execute()),
  }),
  // Spec 09 §2.12: the sync's safety run, then the check that repairs gaps (500 items a night).
  syncSearchIndex: () => useCases.syncSearchIndex().execute(),
  checkSearchIndex: () => useCases.reindexSearch().execute({ mode: "check", limit: 500 }),
  // Spec 11 §7: crawler address lists, then old cached answers and crawler visits.
  refreshCrawlerIpRanges: () => new RefreshCrawlerIpRanges(new FetchCrawlerIpRanges(), reportCache(), clock).execute(),
  purgeAnalyticsData: () => new PurgeAnalyticsData(reportCache(), crawlerVisits(), clock).execute(),
};

/** GET /api/cron/publish-due, called every minute by an external cron (spec 03 §2.3). */
export const publishDueJobs = {
  publishDueArticles: () => useCases.publishDueArticles().execute(),
  // Spec 06 §2.7 B: readers already see a due brief (§2.7 A); this records it and tells search engines.
  publishDueBriefs: () => useCases.publishDueBriefs().execute(),
  // Spec 09 §2.12 B: search picks up what changed in the last minute (after the publishes above).
  syncSearchIndex: () => useCases.syncSearchIndex().execute(),
};

export const cronSecret = (): string | undefined => serverEnv().CRON_SECRET;

/** Every module's routes use this to find the signed-in staff member. */
export const actorResolver = (): ActorResolver => new CookieActorResolver(useCases.getCurrentActor);

export const siteUrl = (): string => serverEnv().NEXT_PUBLIC_SITE_URL;
/** The IndexNow key file's text (spec 08 §6); made on first use. */
export const indexNowKey = (): Promise<string> => getIndexNowKey().execute();
