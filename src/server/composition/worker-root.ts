import { CleanExpiredSessions } from "@/server/modules/access/application/clean-expired-sessions.use-case";
import { ExpireStaffAccess } from "@/server/modules/access/application/expire-staff-access.use-case";
import { PrismaSessionRepository } from "@/server/modules/access/infrastructure/prisma-session-repository";
import { PrismaStaffRepository } from "@/server/modules/access/infrastructure/prisma-staff-repository";
import { CleanAbandonedUploads } from "@/server/modules/media/application/clean-abandoned-uploads.use-case";
import { ProcessMedia } from "@/server/modules/media/application/process-media.use-case";
import { FfmpegAudioProcessor } from "@/server/modules/media/infrastructure/ffmpeg-audio-processor";
import { PopplerDocumentInspector } from "@/server/modules/media/infrastructure/poppler-document-inspector";
import { PrismaMediaRepository } from "@/server/modules/media/infrastructure/prisma-media-repository";
import { PrismaMediaUploadRepository } from "@/server/modules/media/infrastructure/prisma-media-upload-repository";
import { R2FileStorage } from "@/server/modules/media/infrastructure/r2-file-storage";
import { SharpImageInspector } from "@/server/modules/media/infrastructure/sharp-image-inspector";
import { PrismaAuditLog } from "@/server/platform/audit/prisma-audit-log";
import { SystemClock } from "@/server/platform/clock/system-clock";
import { requireR2Config } from "@/server/platform/config/server-env";
import { createPrismaClient } from "@/server/platform/database/prisma-client";
import { UuidV7Generator } from "@/server/platform/ids/uuid-v7-generator";
import { PostgresRateLimiter } from "@/server/platform/rate-limit/postgres-rate-limiter";

/**
 * Builds use cases for the standalone pg-boss worker process (ADR 008).
 * Kept separate from composition-root.ts so it does not pull in Next.js "server-only".
 */
export function createWorkerUseCases(databaseUrl: string) {
  const prisma = createPrismaClient(databaseUrl);
  const clock = new SystemClock();
  const ids = new UuidV7Generator();
  const staff = new PrismaStaffRepository(prisma);
  const sessions = new PrismaSessionRepository(prisma);
  const audit = new PrismaAuditLog(prisma, ids);
  const rateLimiter = new PostgresRateLimiter(prisma, clock);

  const mediaRepo = new PrismaMediaRepository(prisma);
  const mediaUploadRepo = new PrismaMediaUploadRepository(prisma);
  const storage = new R2FileStorage(() => requireR2Config());
  const imageInspector = new SharpImageInspector();
  const audioProcessor = new FfmpegAudioProcessor();
  const documentInspector = new PopplerDocumentInspector();

  return {
    expireStaffAccess: new ExpireStaffAccess(staff, sessions, audit, clock),
    cleanExpiredSessions: new CleanExpiredSessions(sessions, rateLimiter, clock),
    cleanAbandonedUploads: new CleanAbandonedUploads(mediaUploadRepo, storage, clock),
    processMedia: new ProcessMedia(
      mediaRepo,
      storage,
      imageInspector,
      audioProcessor,
      documentInspector,
      clock,
    ),
    disconnect: () => prisma.$disconnect(),
  };
}
