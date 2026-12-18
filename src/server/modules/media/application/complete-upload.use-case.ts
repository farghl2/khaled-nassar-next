import type { ClockPort } from "@/server/platform/clock/clock.port";
import type { TransactionRunner } from "@/server/platform/database/transaction-runner.port";
import { ForbiddenError } from "@/server/platform/errors/application-errors";
import type { JobQueue } from "@/server/platform/job-queue/job-queue.port";
import { requirePermission, type Actor } from "@/server/platform/permissions/actor";
import type { CompleteUploadRequestDto, MediaDto } from "@/shared/contracts/media.contract";
import { Media } from "../domain/media";
import { UploadedFileMismatchError, UploadExpiredError, UploadNotFoundError } from "../domain/media-errors";
import { toMediaDto } from "./media-mapper";
import type { FileStorage } from "./ports/file-storage.port";
import type { MediaRepository } from "./ports/media-repository.port";
import type { MediaUploadRepository } from "./ports/media-upload-repository.port";
import { PROCESS_MEDIA_JOB, PROCESS_MEDIA_JOB_OPTIONS } from "./media-jobs";


export class CompleteUpload {
  constructor(
    private readonly media: MediaRepository,
    private readonly uploads: MediaUploadRepository,
    private readonly storage: FileStorage,
    private readonly jobQueue: JobQueue,
    private readonly tx: TransactionRunner,
    private readonly clock: ClockPort,
    private readonly publicMediaUrl?: string,
  ) {}

  async execute(actor: Actor, uploadId: string, details: CompleteUploadRequestDto): Promise<MediaDto> {
    requirePermission(actor, "media");

    const upload = await this.uploads.findById(uploadId);
    // A reader's upload is completed only by its form (CompletePublicUpload), never from the library.
    if (!upload || upload.props.startedBy === null) throw new UploadNotFoundError();
    if (upload.props.startedBy !== actor.id && !actor.isOwner) {
      throw new ForbiddenError("UPLOAD_OWNER_ONLY", "You can only complete your own upload");
    }

    const now = this.clock.now();
    if (upload.isExpired(now)) throw new UploadExpiredError();

    const head = await this.storage.head(upload.props.bucket, upload.props.objectKey);
    if (!head) {
      throw new UploadedFileMismatchError("Uploaded file was not found in storage");
    }
    if (head.contentLength !== upload.props.declaredBytes) {
      throw new UploadedFileMismatchError("Uploaded file size does not match declared size");
    }
    if (head.contentType !== upload.props.declaredMimeType.toLowerCase()) {
      throw new UploadedFileMismatchError("Uploaded file type does not match declared type");
    }

    const originalFileName = upload.props.objectKey.split("/").pop() ?? "file";
    const entity = Media.create({
      id: upload.id,
      kind: upload.props.kind,
      bucket: upload.props.bucket,
      originalKey: upload.props.objectKey,
      originalFileName,
      mimeType: upload.props.declaredMimeType,
      bytes: upload.props.declaredBytes,
      uploadedBy: actor.id,
      details,
      now,
    });

    await this.tx.run(async () => {
      await this.media.save(entity);
      await this.uploads.delete(upload.id);
      await this.jobQueue.enqueue(PROCESS_MEDIA_JOB, { mediaId: entity.id }, PROCESS_MEDIA_JOB_OPTIONS);
    });

    return toMediaDto(entity, 0, this.publicMediaUrl);
  }
}
