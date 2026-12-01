import type { MediaDto, MediaUrlsDto } from "@/shared/contracts/media.contract";
import type { Media } from "../domain/media";

function joinUrl(base: string | undefined, key: string): string {
  if (!base) return `/${key}`;
  return `${base.replace(/\/$/, "")}/${key}`;
}

export function buildMediaUrls(media: Media, publicMediaUrl?: string): MediaUrlsDto {
  const p = media.props;
  if (p.bucket === "private") return {};

  const urls: MediaUrlsDto = {
    original: joinUrl(publicMediaUrl, p.originalKey),
  };
  if (p.kind === "audio") {
    // Without the worker, audio isn't transcoded and readers get the file as uploaded.
    urls.audio = joinUrl(publicMediaUrl, p.processedKey ?? p.originalKey);
    if (p.peaksKey) urls.peaks = joinUrl(publicMediaUrl, p.peaksKey);
  }
  if (p.kind === "document" && p.processedKey) {
    urls.preview = joinUrl(publicMediaUrl, p.processedKey);
  }
  return urls;
}

export function toMediaDto(media: Media, usageCount: number, publicMediaUrl?: string): MediaDto {
  const p = media.props;
  return {
    id: p.id,
    kind: p.kind,
    bucket: p.bucket,
    status: p.status,
    fileName: p.originalFileName,
    mimeType: p.mimeType,
    bytes: p.bytes,
    width: p.width,
    height: p.height,
    dominantColor: p.dominantColor,
    durationSeconds: p.durationSeconds,
    pages: p.pages,
    altAr: p.altAr,
    altEn: p.altEn,
    captionAr: p.captionAr,
    captionEn: p.captionEn,
    credit: p.credit,
    sourceUrl: p.sourceUrl,
    license: p.license,
    processingError: p.processingError,
    urls: buildMediaUrls(media, publicMediaUrl),
    usageCount,
    createdAt: p.createdAt.toISOString(),
    updatedAt: p.updatedAt.toISOString(),
  };
}
