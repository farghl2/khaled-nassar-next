/**
 * What the works module needs from outside (spec 10 §4). The composition root builds each from the media
 * module's public use cases and the platform; tests use small fakes.
 */

/** A ready public image, as a page draws it. */
export type CoverImage = { id: string; url: string; width: number; height: number; altAr: string | null; altEn: string | null };

export type PublicUploadStart = { uploadId: string; uploadUrl: string; headers: Record<string, string>; expiresAt: string; uploadToken: string };

export type SampleFile = { mediaId: string; fileName: string; bytes: number; mimeType: string };

export interface WorkMedia {
  /** Throws the media module's error when the image can't be a cover (missing, not ready, not an image). */
  assertCoverUsable(mediaId: string): Promise<void>;
  covers(mediaIds: readonly string[]): Promise<Map<string, CoverImage>>;
  /** Records the cover a work uses (`RecordMediaUsage`), so the image can't be deleted while used. */
  recordCover(workId: string, mediaIds: readonly string[]): Promise<void>;
  /** A reader's presigned upload to the private bucket (spec 10 §2.1). */
  startSampleUpload(input: { fileName: string; contentType: string; bytes: number }): Promise<PublicUploadStart>;
  /** Completes the reader's upload; throws when the token, the stored file or its first bytes are wrong. */
  completeSampleUpload(input: { uploadId: string; uploadToken: string }): Promise<string>;
  sampleFiles(mediaIds: readonly string[]): Promise<Map<string, SampleFile>>;
  /** A 5-minute link that downloads the file as an attachment. */
  sampleDownload(mediaId: string, fileName: string): Promise<{ url: string; expiresAt: string }>;
  /**
   * Deletes a reader's file: its media row in the caller's transaction, then the stored objects. Samples have
   * no usage rows: they are reached only through their request.
   */
  deleteSample(mediaId: string): Promise<void>;
}

/** Refreshes the cached public pages that show works and reviews (cache tag `works`). */
export interface PublicWorksRefresh {
  worksChanged(): Promise<void>;
}

/** Staff alerts for a new request: a no-op until an email provider exists (spec 09 §2.3). */
export interface RequestAlerts {
  newProofreadingRequest(input: { id: string }): Promise<void>;
}
