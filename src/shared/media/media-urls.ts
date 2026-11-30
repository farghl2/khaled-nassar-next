import { publicEnv } from "@/shared/config/env";
import type { MediaDto } from "@/shared/contracts/media.contract";

export const MEDIA_IMAGE_WIDTHS = [320, 480, 640, 800, 1080, 1280, 1600] as const;

function joinMediaUrl(keyOrUrl: string): string {
  if (/^https?:\/\//i.test(keyOrUrl)) return keyOrUrl;
  const base = publicEnv.NEXT_PUBLIC_MEDIA_URL.replace(/\/+$/, "");
  const cleanKey = keyOrUrl.replace(/^\/+/, "");
  return `${base}/${cleanKey}`;
}

/** Builds a public media URL from NEXT_PUBLIC_MEDIA_URL and an object key (or passes through an existing URL). */
export function mediaUrl(keyOrUrl: string): string {
  return joinMediaUrl(keyOrUrl);
}

export function imageUrl(keyOrUrl: string): string {
  return joinMediaUrl(keyOrUrl);
}

export function audioUrl(keyOrUrl: string): string {
  return joinMediaUrl(keyOrUrl);
}

export function peaksUrl(keyOrUrl: string): string {
  return joinMediaUrl(keyOrUrl);
}

export function documentPreviewUrl(keyOrUrl: string): string {
  return joinMediaUrl(keyOrUrl);
}

/** Returns the displayable thumbnail/preview URL for a public media item, if available. */
export function resolveMediaPreviewUrl(media: Pick<MediaDto, "bucket" | "kind" | "urls">): string | undefined {
  if (media.bucket === "private") return undefined;
  if (media.kind === "image" && media.urls.original) return imageUrl(media.urls.original);
  if (media.kind === "document" && media.urls.preview) return documentPreviewUrl(media.urls.preview);
  return undefined;
}
