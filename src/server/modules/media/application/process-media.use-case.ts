import type { ClockPort } from "@/server/platform/clock/clock.port";
import type { Media } from "../domain/media";
import type { MediaBucket, MediaKind } from "../domain/media-kind";
import { documentPreviewKey, peaksKey, processedAudioKey } from "../domain/object-keys";
import type { AudioProcessor } from "./ports/audio-processor.port";
import type { DocumentInspector } from "./ports/document-inspector.port";
import type { FileStorage } from "./ports/file-storage.port";
import type { ImageInspector } from "./ports/image-inspector.port";
import type { MediaRepository } from "./ports/media-repository.port";

const INVALID_CONTENT_REASON = "File content does not match declared type";

/**
 * How much of an audio file a "head" processor gets: the whole file for practically every recording
 * (25 MB is about 50 minutes at 64 kbps), without pulling a 200 MB upload into a serverless function.
 */
export const AUDIO_HEAD_BYTES = 25 * 1024 * 1024;

function asciiAt(bytes: Uint8Array, offset: number, length: number): string {
  if (bytes.byteLength < offset + length) return "";
  return String.fromCharCode(...bytes.subarray(offset, offset + length));
}

function isImageMagic(bytes: Uint8Array): boolean {
  if (bytes.byteLength < 4) return false;
  // JPEG: FF D8 FF
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return true;
  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    bytes.byteLength >= 8 &&
    bytes[0] === 0x89 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x4e &&
    bytes[3] === 0x47
  ) {
    return true;
  }
  // GIF87a / GIF89a
  if (asciiAt(bytes, 0, 4) === "GIF8") return true;
  // WebP: RIFF....WEBP
  if (asciiAt(bytes, 0, 4) === "RIFF" && asciiAt(bytes, 8, 4) === "WEBP") return true;
  // AVIF: ....ftypavif / avis / mif1
  if (asciiAt(bytes, 4, 4) === "ftyp") {
    const brand = asciiAt(bytes, 8, 4);
    if (brand === "avif" || brand === "avis" || brand === "mif1") return true;
  }
  return false;
}

function isAudioMagic(bytes: Uint8Array): boolean {
  if (bytes.byteLength < 4) return false;
  // MP3 ID3 tag or MPEG frame sync
  if (asciiAt(bytes, 0, 3) === "ID3") return true;
  if (bytes[0] === 0xff && ((bytes[1] ?? 0) & 0xe0) === 0xe0) return true;
  // MP4 / M4A / AAC-in-MP4
  if (asciiAt(bytes, 4, 4) === "ftyp") return true;
  // WAV: RIFF....WAVE
  if (asciiAt(bytes, 0, 4) === "RIFF" && asciiAt(bytes, 8, 4) === "WAVE") return true;
  // Ogg
  if (asciiAt(bytes, 0, 4) === "OggS") return true;
  // WebM / Matroska EBML
  if (bytes[0] === 0x1a && bytes[1] === 0x45 && bytes[2] === 0xdf && bytes[3] === 0xa3) return true;
  return false;
}

function isPdfMagic(bytes: Uint8Array): boolean {
  return asciiAt(bytes, 0, 5) === "%PDF-";
}

function isDocumentMagic(bytes: Uint8Array, bucket: MediaBucket): boolean {
  if (isPdfMagic(bytes)) return true;
  if (bucket !== "private" || bytes.byteLength < 4) return false;
  // DOCX (ZIP): PK\x03\x04
  if (bytes[0] === 0x50 && bytes[1] === 0x4b && bytes[2] === 0x03 && bytes[3] === 0x04) return true;
  // Legacy DOC (OLE2): D0 CF 11 E0
  if (bytes[0] === 0xd0 && bytes[1] === 0xcf && bytes[2] === 0x11 && bytes[3] === 0xe0) return true;
  return false;
}

function matchesKindMagic(kind: MediaKind, bucket: MediaBucket, bytes: Uint8Array): boolean {
  if (kind === "image") return isImageMagic(bytes);
  if (kind === "audio") return isAudioMagic(bytes);
  return isDocumentMagic(bytes, bucket);
}

export interface ProcessMediaInput {
  mediaId: string;
  isFinalAttempt?: boolean;
}

/**
 * Checks an upload's real type and prepares it for readers, then marks it ready or failed (spec 02 §4).
 * Runs on the worker (pg-boss) or right after the upload response on Vercel, depending on JOB_RUNNER.
 */
export class ProcessMedia {
  constructor(
    private readonly media: MediaRepository,
    private readonly storage: FileStorage,
    private readonly imageInspector: ImageInspector,
    private readonly audioProcessor: AudioProcessor,
    private readonly documentInspector: DocumentInspector,
    private readonly clock: ClockPort,
  ) {}

  async execute(input: ProcessMediaInput): Promise<void> {
    const entity = await this.media.findById(input.mediaId);
    if (!entity || entity.props.status !== "processing") return;

    const { bucket, originalKey, kind } = entity.props;

    try {
      const header = await this.storage.readRange(bucket, originalKey, 0, 63);
      if (!matchesKindMagic(kind, bucket, header)) {
        await this.rejectInvalidFile(entity);
        return;
      }

      if (kind === "image") {
        await this.processImage(entity);
      } else if (kind === "audio") {
        await this.processAudio(entity);
      } else {
        await this.processDocument(entity);
      }
    } catch (error) {
      if (input.isFinalAttempt) {
        const reason = error instanceof Error && error.message.trim() ? error.message : "Processing failed";
        entity.markFailed(reason, this.clock.now());
        await this.media.save(entity);
        return;
      }
      throw error;
    }
  }

  private async rejectInvalidFile(entity: Media): Promise<void> {
    await this.storage.delete(entity.props.bucket, entity.props.originalKey);
    entity.markFailed(INVALID_CONTENT_REASON, this.clock.now());
    await this.media.save(entity);
  }

  private async processImage(entity: Media): Promise<void> {
    const { bucket, originalKey } = entity.props;
    const raw = await this.storage.get(bucket, originalKey);
    const info = await this.imageInspector.inspect(raw);
    if (!info) {
      await this.rejectInvalidFile(entity);
      return;
    }

    const stripped = await this.imageInspector.stripLocation(raw);
    await this.storage.put({
      bucket,
      key: originalKey,
      body: stripped,
      contentType: info.mimeType,
    });

    entity.markReady(
      {
        mimeType: info.mimeType,
        width: info.width,
        height: info.height,
        dominantColor: info.dominantColor,
      },
      this.clock.now(),
    );
    await this.media.save(entity);
  }

  private async processAudio(entity: Media): Promise<void> {
    const { bucket, originalKey, bytes: totalBytes, mimeType } = entity.props;
    const bytes =
      this.audioProcessor.reads === "head"
        ? await this.storage.readRange(bucket, originalKey, 0, AUDIO_HEAD_BYTES - 1)
        : await this.storage.get(bucket, originalKey);
    const result = await this.audioProcessor.process({ bytes, totalBytes, mimeType });

    let processedKey: string | null = null;
    if (result.transcoded) {
      processedKey = processedAudioKey(entity.id);
      await this.storage.put({ bucket, key: processedKey, body: result.transcoded.bytes, contentType: result.transcoded.contentType });
    }

    let pkKey: string | null = null;
    if (result.peaks) {
      pkKey = peaksKey(entity.id);
      await this.storage.put({
        bucket,
        key: pkKey,
        body: new TextEncoder().encode(JSON.stringify(result.peaks)),
        contentType: "application/json",
      });
    }

    entity.markReady({ durationSeconds: result.durationSeconds, processedKey, peaksKey: pkKey }, this.clock.now());
    await this.media.save(entity);
  }

  private async processDocument(entity: Media): Promise<void> {
    const { bucket, originalKey } = entity.props;
    if (bucket === "private") {
      entity.markReady({}, this.clock.now());
      await this.media.save(entity);
      return;
    }

    const raw = await this.storage.get(bucket, originalKey);
    const doc = await this.documentInspector.inspect(raw);
    if (!doc.isPdf) {
      await this.rejectInvalidFile(entity);
      return;
    }

    let previewKey: string | null = null;
    if (doc.previewPng) {
      previewKey = documentPreviewKey(entity.id);
      await this.storage.put({
        bucket,
        key: previewKey,
        body: doc.previewPng,
        contentType: "image/png",
      });
    }

    entity.markReady(
      {
        pages: doc.pages,
        processedKey: previewKey,
      },
      this.clock.now(),
    );
    await this.media.save(entity);
  }
}
