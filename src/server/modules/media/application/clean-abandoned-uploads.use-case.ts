import type { ClockPort } from "@/server/platform/clock/clock.port";
import type { FileStorage } from "./ports/file-storage.port";
import type { MediaUploadRepository } from "./ports/media-upload-repository.port";

/** Nightly job: deletes expired upload sessions and best-effort deletes their storage objects. */
export class CleanAbandonedUploads {
  constructor(
    private readonly mediaUploadRepo: MediaUploadRepository,
    private readonly fileStorage: FileStorage,
    private readonly clock: ClockPort,
  ) {}

  async execute(): Promise<{ deletedUploads: number }> {
    const expired = await this.mediaUploadRepo.findExpired(this.clock.now());
    let deletedUploads = 0;

    for (const upload of expired) {
      try {
        await this.fileStorage.delete(upload.props.bucket, upload.props.objectKey);
      } catch (error: unknown) {
        console.warn("Failed to delete abandoned upload object from storage", {
          id: upload.id,
          bucket: upload.props.bucket,
          key: upload.props.objectKey,
          error,
        });
      }
      await this.mediaUploadRepo.delete(upload.id);
      deletedUploads += 1;
    }

    return { deletedUploads };
  }
}
