import type { MediaBucket } from "../../domain/media-kind";

export interface PresignPutInput {
  bucket: MediaBucket;
  key: string;
  contentType: string;
  contentLength: number;
  expiresInSeconds: number;
}

export interface PresignedPut {
  url: string;
  headers: Record<string, string>;
}

export interface PresignGetInput {
  bucket: MediaBucket;
  key: string;
  expiresInSeconds: number;
  /** Download as an attachment with this name instead of opening in the browser (reader files, spec 10 §2.1). */
  downloadFileName?: string;
}

export interface ObjectHead {
  contentLength: number;
  contentType: string;
}

export interface PutObjectInput {
  bucket: MediaBucket;
  key: string;
  body: Uint8Array;
  contentType: string;
}

/** Object storage port for media files (R2 in production, MinIO in tests, in-memory in unit tests). */
export interface FileStorage {
  presignPut(input: PresignPutInput): Promise<PresignedPut>;
  presignGet(input: PresignGetInput): Promise<string>;
  head(bucket: MediaBucket, key: string): Promise<ObjectHead | null>;
  readRange(bucket: MediaBucket, key: string, start: number, end: number): Promise<Uint8Array>;
  get(bucket: MediaBucket, key: string): Promise<Uint8Array>;
  put(input: PutObjectInput): Promise<void>;
  delete(bucket: MediaBucket, key: string): Promise<void>;
}
