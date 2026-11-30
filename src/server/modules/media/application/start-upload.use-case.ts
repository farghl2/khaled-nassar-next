import type { ClockPort } from "@/server/platform/clock/clock.port";
import { ServiceUnavailableError } from "@/server/platform/errors/application-errors";
import type { IdGenerator } from "@/server/platform/ids/id-generator.port";
import { requirePermission, type Actor } from "@/server/platform/permissions/actor";
import type { StartUploadDataDto, StartUploadRequestDto } from "@/shared/contracts/media.contract";
import { assertValidMediaUpload, extensionForMime, type MediaBucket } from "../domain/media-kind";
import { MediaUpload, UPLOAD_TTL_MS } from "../domain/media-upload";
import { originalKey } from "../domain/object-keys";
import type { FileStorage } from "./ports/file-storage.port";
import type { MediaUploadRepository } from "./ports/media-upload-repository.port";

const UPLOAD_TTL_SECONDS = Math.floor(UPLOAD_TTL_MS / 1000);

export class StartUpload {
  constructor(
    private readonly uploads: MediaUploadRepository,
    private readonly storage: FileStorage,
    private readonly ids: IdGenerator,
    private readonly clock: ClockPort,
  ) {}

  async execute(actor: Actor, input: StartUploadRequestDto): Promise<StartUploadDataDto> {
    requirePermission(actor, "media");

    const bucket: MediaBucket = input.private ? "private" : "public";
    const normalizedMime = input.contentType.trim().toLowerCase();
    assertValidMediaUpload(input.kind, bucket, normalizedMime, input.bytes);

    const id = this.ids.newId();
    const key = originalKey(id, input.fileName, extensionForMime(normalizedMime));
    const now = this.clock.now();

    let presigned;
    try {
      presigned = await this.storage.presignPut({
        bucket,
        key,
        contentType: normalizedMime,
        contentLength: input.bytes,
        expiresInSeconds: UPLOAD_TTL_SECONDS,
      });
    } catch (error: unknown) {
      if (error instanceof ServiceUnavailableError) throw error;
      throw new ServiceUnavailableError("SERVICE_UNAVAILABLE", "Media storage is temporarily unavailable");
    }

    const upload = MediaUpload.start({
      id,
      kind: input.kind,
      bucket,
      objectKey: key,
      declaredMimeType: normalizedMime,
      declaredBytes: input.bytes,
      startedBy: actor.id,
      now,
    });
    await this.uploads.save(upload);

    return {
      uploadId: upload.id,
      uploadUrl: presigned.url,
      headers: presigned.headers,
      expiresAt: upload.props.expiresAt.toISOString(),
    };
  }
}
