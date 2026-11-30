import type { MediaBucket, MediaKind } from "./media-kind";

export const UPLOAD_TTL_MS = 15 * 60_000;

export interface MediaUploadProps {
  id: string;
  kind: MediaKind;
  bucket: MediaBucket;
  objectKey: string;
  declaredMimeType: string;
  declaredBytes: number;
  expiresAt: Date;
  startedBy: string;
  createdAt: Date;
}

/** Pending presigned upload session (spec 02 §3). Deleted on completion or nightly cleanup. */
export class MediaUpload {
  constructor(public readonly props: MediaUploadProps) {}

  static start(input: {
    id: string;
    kind: MediaKind;
    bucket: MediaBucket;
    objectKey: string;
    declaredMimeType: string;
    declaredBytes: number;
    startedBy: string;
    now: Date;
  }): MediaUpload {
    return new MediaUpload({
      ...input,
      expiresAt: new Date(input.now.getTime() + UPLOAD_TTL_MS),
      createdAt: input.now,
    });
  }

  get id(): string {
    return this.props.id;
  }

  isExpired(now: Date): boolean {
    return now.getTime() >= this.props.expiresAt.getTime();
  }
}
