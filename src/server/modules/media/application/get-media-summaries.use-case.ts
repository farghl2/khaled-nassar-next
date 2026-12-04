import { buildMediaUrls } from "./media-mapper";
import type { MediaRepository } from "./ports/media-repository.port";

/** What a public page needs of an image (spec 03 §4): URL, size, alt and caption per language, credit. */
export type MediaSummary = {
  id: string;
  url: string;
  width: number;
  height: number;
  altAr: string | null;
  altEn: string | null;
  captionAr: string | null;
  captionEn: string | null;
  credit: string | null;
  dominantColor: string | null;
};

/**
 * Public use case for other modules (articles first): ready public images by id. Unknown, private,
 * not-ready or non-image ids are left out, so a page never links a file readers can't load.
 */
export class GetMediaSummaries {
  constructor(
    private readonly media: MediaRepository,
    private readonly publicMediaUrl?: string,
  ) {}

  async execute(input: { mediaIds: readonly string[] }): Promise<Map<string, MediaSummary>> {
    const result = new Map<string, MediaSummary>();
    for (const id of new Set(input.mediaIds)) {
      const item = await this.media.findById(id);
      if (!item) continue;
      const p = item.props;
      if (p.kind !== "image" || p.bucket !== "public" || p.status !== "ready") continue;
      const url = buildMediaUrls(item, this.publicMediaUrl).original;
      if (!url) continue;
      result.set(id, {
        id,
        url,
        width: p.width ?? 1200,
        height: p.height ?? 675,
        altAr: p.altAr,
        altEn: p.altEn,
        captionAr: p.captionAr,
        captionEn: p.captionEn,
        credit: p.credit,
        dominantColor: p.dominantColor,
      });
    }
    return result;
  }
}
