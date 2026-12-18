import { CreditRequiredError, MediaNotReadyError } from "./media-errors";
import type { MediaBucket, MediaKind } from "./media-kind";

export type MediaStatus = "processing" | "ready" | "failed";

export interface MediaDetailsInput {
  altAr?: string | null;
  altEn?: string | null;
  captionAr?: string | null;
  captionEn?: string | null;
  credit?: string | null;
  sourceUrl?: string | null;
  license?: string | null;
}

export interface MediaProps {
  id: string;
  kind: MediaKind;
  bucket: MediaBucket;
  status: MediaStatus;
  originalKey: string;
  processedKey: string | null;
  peaksKey: string | null;
  originalFileName: string;
  mimeType: string;
  bytes: number;
  checksumSha256: string | null;
  width: number | null;
  height: number | null;
  dominantColor: string | null;
  durationSeconds: number | null;
  pages: number | null;
  altAr: string | null;
  altEn: string | null;
  captionAr: string | null;
  captionEn: string | null;
  credit: string | null;
  sourceUrl: string | null;
  license: string | null;
  processingError: string | null;
  /** Null only for a file a reader sent with a public form (spec 10 §2.1). */
  uploadedBy: string | null;
  createdAt: Date;
  updatedAt: Date;
}

function cleanText(value: string | null | undefined, max: number): string | null {
  if (value === undefined || value === null) return null;
  const trimmed = value.trim();
  if (!trimmed) return null;
  return trimmed.slice(0, max);
}

/** Media metadata entity (spec 02 §3). Enforces credit and state-transition rules. */
export class Media {
  constructor(public props: MediaProps) {}

  static create(input: {
    id: string;
    kind: MediaKind;
    bucket: MediaBucket;
    originalKey: string;
    originalFileName: string;
    mimeType: string;
    bytes: number;
    uploadedBy: string | null;
    details: MediaDetailsInput;
    now: Date;
  }): Media {
    const credit = cleanText(input.details.credit, 200);
    if (input.bucket === "public" && input.kind === "image" && !credit) {
      throw new CreditRequiredError();
    }

    return new Media({
      id: input.id,
      kind: input.kind,
      bucket: input.bucket,
      status: "processing",
      originalKey: input.originalKey,
      processedKey: null,
      peaksKey: null,
      originalFileName: cleanText(input.originalFileName, 200) ?? "file",
      mimeType: input.mimeType.toLowerCase(),
      bytes: input.bytes,
      checksumSha256: null,
      width: null,
      height: null,
      dominantColor: null,
      durationSeconds: null,
      pages: null,
      altAr: cleanText(input.details.altAr, 250),
      altEn: cleanText(input.details.altEn, 250),
      captionAr: cleanText(input.details.captionAr, 500),
      captionEn: cleanText(input.details.captionEn, 500),
      credit,
      sourceUrl: cleanText(input.details.sourceUrl, 500),
      license: cleanText(input.details.license, 200),
      processingError: null,
      uploadedBy: input.uploadedBy,
      createdAt: input.now,
      updatedAt: input.now,
    });
  }

  get id(): string {
    return this.props.id;
  }

  updateDetails(patch: MediaDetailsInput, now: Date): void {
    if (patch.altAr !== undefined) this.props.altAr = cleanText(patch.altAr, 250);
    if (patch.altEn !== undefined) this.props.altEn = cleanText(patch.altEn, 250);
    if (patch.captionAr !== undefined) this.props.captionAr = cleanText(patch.captionAr, 500);
    if (patch.captionEn !== undefined) this.props.captionEn = cleanText(patch.captionEn, 500);
    if (patch.credit !== undefined) this.props.credit = cleanText(patch.credit, 200);
    if (patch.sourceUrl !== undefined) this.props.sourceUrl = cleanText(patch.sourceUrl, 500);
    if (patch.license !== undefined) this.props.license = cleanText(patch.license, 200);

    if (this.props.bucket === "public" && this.props.kind === "image" && !this.props.credit) {
      throw new CreditRequiredError();
    }
    this.props.updatedAt = now;
  }

  markReady(
    result: {
      mimeType?: string;
      checksumSha256?: string | null;
      width?: number | null;
      height?: number | null;
      dominantColor?: string | null;
      durationSeconds?: number | null;
      pages?: number | null;
      processedKey?: string | null;
      peaksKey?: string | null;
    },
    now: Date,
  ): void {
    if (this.props.status !== "processing") {
      throw new MediaNotReadyError("Media can only become ready from processing");
    }
    this.props.status = "ready";
    if (result.mimeType) this.props.mimeType = result.mimeType.toLowerCase();
    if (result.checksumSha256 !== undefined) this.props.checksumSha256 = result.checksumSha256;
    if (result.width !== undefined) this.props.width = result.width;
    if (result.height !== undefined) this.props.height = result.height;
    if (result.dominantColor !== undefined) this.props.dominantColor = result.dominantColor;
    if (result.durationSeconds !== undefined) this.props.durationSeconds = result.durationSeconds;
    if (result.pages !== undefined) this.props.pages = result.pages;
    if (result.processedKey !== undefined) this.props.processedKey = result.processedKey;
    if (result.peaksKey !== undefined) this.props.peaksKey = result.peaksKey;
    this.props.processingError = null;
    this.props.updatedAt = now;
  }

  /**
   * Processing started but never finished, e.g. the serverless function running it was stopped.
   * Without a worker nothing would retry it, so after the time limit it is shown as failed.
   */
  isStuckProcessing(now: Date, timeoutMs: number): boolean {
    return this.props.status === "processing" && now.getTime() - this.props.updatedAt.getTime() >= timeoutMs;
  }

  markFailed(reason: string, now: Date): void {
    if (this.props.status !== "processing") {
      throw new MediaNotReadyError("Media can only fail from processing");
    }
    this.props.status = "failed";
    this.props.processingError = cleanText(reason, 500) ?? "Processing failed";
    this.props.updatedAt = now;
  }
}
