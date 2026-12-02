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
import { AesGcmSecretBox } from "@/server/modules/access/infrastructure/aes-gcm-secret-box";
import { deriveAuthKey } from "@/server/modules/access/infrastructure/auth-keys";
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
import { NullOwnerLabels } from "@/server/modules/media/application/ports/owner-labels.port";
import { RecordMediaUsage } from "@/server/modules/media/application/record-media-usage.use-case";
import { StartUpload } from "@/server/modules/media/application/start-upload.use-case";
import { UpdateMediaDetails } from "@/server/modules/media/application/update-media-details.use-case";
import { PrismaMediaRepository } from "@/server/modules/media/infrastructure/prisma-media-repository";
import { PrismaMediaUploadRepository } from "@/server/modules/media/infrastructure/prisma-media-upload-repository";
import { R2FileStorage } from "@/server/modules/media/infrastructure/r2-file-storage";

import {
  AssertSectionExists,
  GetSectionBySlug,
  GetTagBySlug,
  ListPublicSections,
  ResolveTags,
  SectionNotFoundError,
  TagsNotFoundError,
  type ArticleTaxonomyUsage,
} from "@/server/modules/taxonomy";
import { PrismaSectionRepository } from "@/server/modules/taxonomy/infrastructure/prisma-section-repository";
import { PrismaTagRepository } from "@/server/modules/taxonomy/infrastructure/prisma-tag-repository";
import { ArticlesTaxonomyUsage } from "@/server/modules/articles";
import { PrismaArticleRepository } from "@/server/modules/articles/infrastructure/prisma-article-repository";
import { PrismaRevisionRepository } from "@/server/modules/articles/infrastructure/prisma-revision-repositories";
import { ArticleEditorAssembler } from "@/server/modules/articles/application/article-editor-view";
import { ArticleSlugAvailability } from "@/server/modules/articles/application/slug-availability";
import { ChangeSlug } from "@/server/modules/articles/application/change-slug.use-case";
import { CheckSlug } from "@/server/modules/articles/application/check-slug.use-case";
import { CreateArticle } from "@/server/modules/articles/application/create-article.use-case";
import { GetArticleForEditing } from "@/server/modules/articles/application/get-article-for-editing.use-case";
import { HoldEditLock } from "@/server/modules/articles/application/hold-edit-lock.use-case";
import { ListArticles } from "@/server/modules/articles/application/list-articles.use-case";
import { ReleaseEditLock } from "@/server/modules/articles/application/release-edit-lock.use-case";
import { SaveVersion } from "@/server/modules/articles/application/save-version.use-case";
import { SaveWorkingCopy } from "@/server/modules/articles/application/save-working-copy.use-case";
import { UpdateArticleSettings } from "@/server/modules/articles/application/update-article-settings.use-case";
import {
  NoArticleViews,
  type ArticleTaxonomy,
  type MediaCheck,
  type MediaGateway,
} from "@/server/modules/articles/application/ports/article-ports";
import { ApplicationError } from "@/server/platform/errors/application-errors";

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
const ownerLabels = new NullOwnerLabels();
const fileStorage = new R2FileStorage(() => requireR2Config());
const txRunner = () => new PrismaTransactionRunner(database());
const sectionRepo = () => new PrismaSectionRepository(database());
const tagRepo = () => new PrismaTagRepository(database());
const articleRepo = () => new PrismaArticleRepository(database());
// Spec 04 §2.3: the articles module answers the taxonomy module's questions about articles.
const articleTaxonomyUsage = (): ArticleTaxonomyUsage => new ArticlesTaxonomyUsage(articleRepo(), audit());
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
    return new ListPublicSections(sectionRepo(), articleTaxonomyUsage()).execute({ language: "ar" });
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
const articleEditor = () => new ArticleEditorAssembler(articleTaxonomy(), articleMedia());
const articleSlugs = () => new ArticleSlugAvailability(articleRepo());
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
  listPublicSections: (): ListPublicSections => new ListPublicSections(sectionRepo(), articleTaxonomyUsage()),
  listArticles: (): ListArticles => new ListArticles(articleRepo(), new NoArticleViews()),
  createArticle: (): CreateArticle => new CreateArticle(articleRepo(), articleTaxonomy(), articleEditor(), audit(), txRunner(), ids, clock),
  getArticleForEditing: (): GetArticleForEditing => new GetArticleForEditing(articleRepo(), articleEditor()),
  updateArticleSettings: (): UpdateArticleSettings =>
    new UpdateArticleSettings(articleRepo(), articleTaxonomy(), articleMedia(), articleEditor(), audit(), txRunner(), clock),
  saveWorkingCopy: (): SaveWorkingCopy => new SaveWorkingCopy(articleRepo(), articleMedia(), articleEditor(), txRunner(), clock),
  holdEditLock: (): HoldEditLock => new HoldEditLock(articleRepo(), clock),
  releaseEditLock: (): ReleaseEditLock => new ReleaseEditLock(articleRepo()),
  saveVersion: (): SaveVersion => new SaveVersion(articleRepo(), revisionRepo(), audit(), txRunner(), ids, clock),
  changeSlug: (): ChangeSlug => new ChangeSlug(articleRepo(), articleSlugs(), articleEditor(), audit(), txRunner(), clock),
  checkSlug: (): CheckSlug => new CheckSlug(articleRepo(), articleSlugs()),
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
};

export const cronSecret = (): string | undefined => serverEnv().CRON_SECRET;

/** Every module's routes use this to find the signed-in staff member. */
export const actorResolver = (): ActorResolver => new CookieActorResolver(useCases.getCurrentActor);
