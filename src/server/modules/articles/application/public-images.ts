import type { PublicImage } from "@/shared/contracts/public-articles.contract";
import type { Language } from "../domain/working-copy";
import type { MediaSummary } from "./ports/article-ports";

/** A media item as a public page shows it, in the page's language (alt and caption fall back to the other one). */
export function toPublicImage(summary: MediaSummary, language: Language): PublicImage {
  const pick = (ar: string | null, en: string | null) => (language === "ar" ? (ar ?? en) : (en ?? ar));
  return {
    mediaId: summary.id,
    url: summary.url,
    width: summary.width,
    height: summary.height,
    alt: pick(summary.altAr, summary.altEn),
    caption: pick(summary.captionAr, summary.captionEn),
    credit: summary.credit,
    dominantColor: summary.dominantColor,
  };
}
