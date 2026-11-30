import { MediaTooLargeError, MediaTypeNotAllowedError } from "./media-errors";

export type MediaKind = "image" | "audio" | "document";
export type MediaBucket = "public" | "private";

const MB = 1024 * 1024;

const ALLOWED_TYPES: Record<MediaKind, Record<MediaBucket, readonly string[]>> = {
  image: {
    public: ["image/jpeg", "image/png", "image/webp", "image/avif", "image/gif"],
    private: ["image/jpeg", "image/png", "image/webp", "image/avif", "image/gif"],
  },
  audio: {
    public: ["audio/mpeg", "audio/mp4", "audio/aac", "audio/x-m4a", "audio/wav", "audio/ogg", "audio/webm"],
    private: ["audio/mpeg", "audio/mp4", "audio/aac", "audio/x-m4a", "audio/wav", "audio/ogg", "audio/webm"],
  },
  document: {
    public: ["application/pdf"],
    private: [
      "application/pdf",
      "application/msword",
      "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    ],
  },
};

const MAX_BYTES: Record<MediaKind, Record<MediaBucket, number>> = {
  image: { public: 15 * MB, private: 15 * MB },
  audio: { public: 200 * MB, private: 200 * MB },
  document: { public: 20 * MB, private: 10 * MB },
};

const EXT_BY_MIME: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "image/avif": "avif",
  "image/gif": "gif",
  "audio/mpeg": "mp3",
  "audio/mp4": "m4a",
  "audio/aac": "aac",
  "audio/x-m4a": "m4a",
  "audio/wav": "wav",
  "audio/ogg": "ogg",
  "audio/webm": "webm",
  "application/pdf": "pdf",
  "application/msword": "doc",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document": "docx",
};

export function isMimeAllowed(kind: MediaKind, bucket: MediaBucket, mimeType: string): boolean {
  return ALLOWED_TYPES[kind][bucket].includes(mimeType.toLowerCase());
}

export function maxBytesFor(kind: MediaKind, bucket: MediaBucket): number {
  return MAX_BYTES[kind][bucket];
}

export function extensionForMime(mimeType: string): string {
  return EXT_BY_MIME[mimeType.toLowerCase()] ?? "bin";
}

export function assertValidMediaUpload(kind: MediaKind, bucket: MediaBucket, mimeType: string, bytes: number): void {
  const normalized = mimeType.toLowerCase();
  if (!isMimeAllowed(kind, bucket, normalized)) throw new MediaTypeNotAllowedError(mimeType);
  const limit = maxBytesFor(kind, bucket);
  if (bytes <= 0 || bytes > limit) throw new MediaTooLargeError(limit);
}
