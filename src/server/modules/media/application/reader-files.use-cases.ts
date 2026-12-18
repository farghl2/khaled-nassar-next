import { createHash, randomBytes, timingSafeEqual } from "node:crypto";
import type { ClockPort } from "@/server/platform/clock/clock.port";
import { ServiceUnavailableError } from "@/server/platform/errors/application-errors";
import type { IdGenerator } from "@/server/platform/ids/id-generator.port";
import type { JobQueue } from "@/server/platform/job-queue/job-queue.port";
import { Media } from "../domain/media";
import { MediaNotFoundError, UploadedFileMismatchError, UploadExpiredError, UploadNotFoundError } from "../domain/media-errors";
import { assertValidMediaUpload, extensionForMime } from "../domain/media-kind";
import { MediaUpload, UPLOAD_TTL_MS } from "../domain/media-upload";
import { documentPreviewKey, originalKey } from "../domain/object-keys";
import type { FileStorage } from "./ports/file-storage.port";
import type { MediaRepository } from "./ports/media-repository.port";
import type { MediaUploadRepository } from "./ports/media-upload-repository.port";
import { PROCESS_MEDIA_JOB, PROCESS_MEDIA_JOB_OPTIONS } from "./media-jobs";

/*
 * Files readers send with a public form (spec 10 §2.1): private documents only, started with a one-time
 * token instead of a signed-in user, never shown in the library, opened only through the row that owns them.
 * The calling module checks the form ticket and the rate limit before it starts an upload.
 */

const DOWNLOAD_TTL_SECONDS = 300;
const hashOf = (token: string) => createHash("sha256").update(token).digest();

/** The first bytes of the documents a reader may send: PDF, legacy Word, and Word (a ZIP). */
const SIGNATURES: Record<string, readonly number[]> = {
  "application/pdf": [0x25, 0x50, 0x44, 0x46],
  "application/msword": [0xd0, 0xcf, 0x11, 0xe0],
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document": [0x50, 0x4b, 0x03, 0x04],
};

export function startsLike(mimeType: string, bytes: Uint8Array): boolean {
  const signature = SIGNATURES[mimeType];
  return signature !== undefined && signature.every((byte, index) => bytes[index] === byte);
}

export type ReaderUploadStart = { uploadId: string; uploadUrl: string; headers: Record<string, string>; expiresAt: string; uploadToken: string };

/** Starts a reader's upload: a presigned PUT and a one-time token the form sends back when it is submitted. */
export class StartPublicUpload {
  constructor(
    private readonly uploads: MediaUploadRepository,
    private readonly storage: FileStorage,
    private readonly ids: IdGenerator,
    private readonly clock: ClockPort,
  ) {}

  async execute(input: { fileName: string; contentType: string; bytes: number }): Promise<ReaderUploadStart> {
    const mimeType = input.contentType.trim().toLowerCase();
    assertValidMediaUpload("document", "private", mimeType, input.bytes);
    const id = this.ids.newId();
    const key = originalKey(id, input.fileName, extensionForMime(mimeType));
    let presigned;
    try {
      presigned = await this.storage.presignPut({ bucket: "private", key, contentType: mimeType, contentLength: input.bytes, expiresInSeconds: Math.floor(UPLOAD_TTL_MS / 1000) });
    } catch (error: unknown) {
      if (error instanceof ServiceUnavailableError) throw error;
      throw new ServiceUnavailableError("SERVICE_UNAVAILABLE", "Media storage is temporarily unavailable");
    }
    const token = randomBytes(24).toString("base64url");
    const upload = MediaUpload.start({ id, kind: "document", bucket: "private", objectKey: key, declaredMimeType: mimeType, declaredBytes: input.bytes, startedBy: null, publicTokenHash: hashOf(token).toString("hex"), now: this.clock.now() });
    await this.uploads.save(upload);
    return { uploadId: id, uploadUrl: presigned.url, headers: presigned.headers, expiresAt: upload.props.expiresAt.toISOString(), uploadToken: token };
  }
}

/**
 * Completes a reader's upload when the form is sent: checks the token, the expiry, the stored size and type
 * and the file's first bytes, then saves the media row with no uploader. Joins the caller's transaction.
 */
export class CompletePublicUpload {
  constructor(
    private readonly media: MediaRepository,
    private readonly uploads: MediaUploadRepository,
    private readonly storage: FileStorage,
    private readonly jobQueue: JobQueue,
    private readonly clock: ClockPort,
  ) {}

  async execute(input: { uploadId: string; uploadToken: string }): Promise<{ mediaId: string }> {
    const upload = await this.uploads.findById(input.uploadId);
    const expected = upload?.props.publicTokenHash ? Buffer.from(upload.props.publicTokenHash, "hex") : null;
    if (!upload || upload.props.startedBy !== null || !expected || expected.length !== 32 || !timingSafeEqual(expected, hashOf(input.uploadToken))) throw new UploadNotFoundError();
    const now = this.clock.now();
    if (upload.isExpired(now)) throw new UploadExpiredError();
    const { bucket, objectKey, declaredBytes, declaredMimeType } = upload.props;
    const head = await this.storage.head(bucket, objectKey);
    if (!head || head.contentLength !== declaredBytes || head.contentType !== declaredMimeType) throw new UploadedFileMismatchError("Uploaded file does not match what was declared");
    if (!startsLike(declaredMimeType, await this.storage.readRange(bucket, objectKey, 0, 3))) throw new UploadedFileMismatchError("Uploaded file is not the declared document type");
    const entity = Media.create({
      id: upload.id,
      kind: "document",
      bucket,
      originalKey: objectKey,
      originalFileName: objectKey.split("/").pop() ?? "file",
      mimeType: declaredMimeType,
      bytes: declaredBytes,
      uploadedBy: null,
      details: {},
      now,
    });
    await this.media.save(entity);
    await this.uploads.delete(upload.id);
    await this.jobQueue.enqueue(PROCESS_MEDIA_JOB, { mediaId: entity.id }, PROCESS_MEDIA_JOB_OPTIONS);
    return { mediaId: entity.id };
  }
}

export type ReaderFile = { mediaId: string; fileName: string; bytes: number; mimeType: string };

/** Names and sizes of readers' files, for the request page. */
export class GetReaderFiles {
  constructor(private readonly media: MediaRepository) {}

  async execute(mediaIds: readonly string[]): Promise<Map<string, ReaderFile>> {
    const found = await Promise.all([...new Set(mediaIds)].map((id) => this.media.findById(id)));
    return new Map(
      found.flatMap((item) => (item && item.props.uploadedBy === null ? [[item.id, { mediaId: item.id, fileName: item.props.originalFileName, bytes: item.props.bytes, mimeType: item.props.mimeType }] as const] : [])),
    );
  }
}

/** A 5-minute download of a reader's file, as an attachment. The calling module checks who may download it. */
export class CreateReaderFileDownload {
  constructor(
    private readonly media: MediaRepository,
    private readonly storage: FileStorage,
    private readonly clock: ClockPort,
  ) {}

  async execute(input: { mediaId: string; fileName: string }): Promise<{ url: string; expiresAt: string }> {
    const item = await this.media.findById(input.mediaId);
    if (!item || item.props.uploadedBy !== null) throw new MediaNotFoundError();
    const url = await this.storage.presignGet({ bucket: "private", key: item.props.originalKey, expiresInSeconds: DOWNLOAD_TTL_SECONDS, downloadFileName: input.fileName });
    return { url, expiresAt: new Date(this.clock.now().getTime() + DOWNLOAD_TTL_SECONDS * 1000).toISOString() };
  }
}

/** Deletes a reader's file: the row in the caller's transaction, then the stored objects (best effort). */
export class DeleteReaderFile {
  constructor(
    private readonly media: MediaRepository,
    private readonly storage: FileStorage,
  ) {}

  async execute(mediaId: string): Promise<void> {
    const item = await this.media.findById(mediaId);
    if (!item || item.props.uploadedBy !== null) return;
    await this.media.delete(item.id);
    for (const key of [item.props.originalKey, documentPreviewKey(item.id)]) {
      try {
        await this.storage.delete("private", key);
      } catch (error: unknown) {
        console.warn("Failed to delete a reader file from storage", { id: item.id, error });
      }
    }
  }
}
