import type { ImageLoaderProps } from "next/image";
import { MEDIA_IMAGE_WIDTHS, mediaUrl } from "./media-urls";

function pickWidth(requested: number): (typeof MEDIA_IMAGE_WIDTHS)[number] {
  for (const w of MEDIA_IMAGE_WIDTHS) {
    if (w >= requested) return w;
  }
  return 1600;
}

/** Custom `next/image` loader using configured Cloudflare widths. */
export default function cloudflareImageLoader({ src, width, quality }: ImageLoaderProps): string {
  const targetWidth = pickWidth(width);
  const targetQuality = quality ?? 80;

  if (src.startsWith("/")) {
    return `${src}?w=${targetWidth}&q=${targetQuality}`;
  }

  const resolved = mediaUrl(src);

  try {
    const parsed = new URL(resolved);
    if (parsed.protocol === "http:" || parsed.hostname === "localhost" || parsed.hostname === "127.0.0.1") {
      parsed.searchParams.set("w", String(targetWidth));
      parsed.searchParams.set("q", String(targetQuality));
      return parsed.toString();
    }
    const cleanPath = parsed.pathname.replace(/^\/+/, "");
    return `${parsed.origin}/cdn-cgi/image/width=${targetWidth},quality=${targetQuality},format=auto/${cleanPath}`;
  } catch {
    return resolved;
  }
}
