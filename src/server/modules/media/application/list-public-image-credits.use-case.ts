import { buildMediaUrls } from "./media-mapper";
import type { MediaRepository } from "./ports/media-repository.port";

/** One line of the photo credits page: a public image in use with its credit, source and licence. */
export type PublicImageCredit = { id: string; url: string; altAr: string | null; altEn: string | null; credit: string | null; sourceUrl: string | null; license: string | null };

/**
 * Every ready public image that something uses (spec 08 §2.17): credits are required on public images
 * (A-MEDIA-01), so the generated list is always complete.
 */
export class ListPublicImageCredits {
  constructor(
    private readonly media: MediaRepository,
    private readonly publicMediaUrl?: string,
  ) {}

  async execute(): Promise<PublicImageCredit[]> {
    const images = await this.media.listUsedPublicImages();
    return images.flatMap((image) => {
      const url = buildMediaUrls(image, this.publicMediaUrl).original;
      if (!url) return [];
      const p = image.props;
      return [{ id: image.id, url, altAr: p.altAr, altEn: p.altEn, credit: p.credit, sourceUrl: p.sourceUrl, license: p.license }];
    });
  }
}
