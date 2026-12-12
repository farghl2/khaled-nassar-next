import type { PageBlock, PageKind } from "../domain/page";
import type { PageRepository } from "../domain/repositories";
import type { CorrectionsLog, ImageCredit, ImageCredits, PublishedCorrection } from "./ports/site-settings-ports";

type Language = "ar" | "en";

/** A published page as readers get it, in one language (spec 08 §4, GetPublishedPage). */
export type PublicPage = {
  id: string;
  kind: PageKind;
  slug: string;
  language: Language;
  title: string;
  body: PageBlock[];
  /** "Last updated": moves only when the published content changed. */
  contentUpdatedAt: Date | null;
  publishedAt: Date | null;
};

/** A published page in lists: footer, menu, sitemaps, llms.txt, structured data policy links. */
export type PublishedPageLink = { id: string; kind: PageKind; slug: string; title: { ar: string; en: string }; contentUpdatedAt: Date | null };

/** Called inside `"use cache"` with the page's tag. `null` for drafts, unpublished, deleted or unknown slugs. */
export class GetPublishedPage {
  constructor(private readonly pages: PageRepository) {}

  async execute(input: { language: Language; slug: string }): Promise<PublicPage | null> {
    const page = await this.pages.findPublicBySlug(input.slug);
    if (!page?.isPublic || !page.props.published) return null;
    const published = page.props.published;
    return {
      id: page.props.id,
      kind: page.props.kind,
      slug: published.slug,
      language: input.language,
      title: input.language === "ar" ? published.titleAr : published.titleEn,
      body: input.language === "ar" ? published.bodyAr : published.bodyEn,
      contentUpdatedAt: page.props.contentUpdatedAt,
      publishedAt: page.props.publishedAt,
    };
  }
}

/** Every published page, built-in kinds first. Called inside `"use cache"` with the `pages` tag. */
export class ListPublishedPages {
  constructor(private readonly pages: PageRepository) {}

  async execute(): Promise<PublishedPageLink[]> {
    const order: PageKind[] = ["editorial", "corrections", "privacy", "contact", "advertise", "credits", "custom"];
    return (await this.pages.listLive())
      .filter((page) => page.isPublic && page.props.published)
      .sort((a, b) => order.indexOf(a.props.kind) - order.indexOf(b.props.kind))
      .map((page) => ({
        id: page.props.id,
        kind: page.props.kind,
        slug: page.props.published!.slug,
        title: { ar: page.props.published!.titleAr, en: page.props.published!.titleEn },
        contentUpdatedAt: page.props.contentUpdatedAt,
      }));
  }
}

export const CORRECTIONS_PAGE_SIZE = 20;

/** /{lang}/corrections (R-PAGE-03, §2.18): newest first, 20 × `page` entries. */
export class GetCorrectionsLog {
  constructor(private readonly corrections: CorrectionsLog) {}

  async execute(input: { language: Language; page: number }): Promise<{ items: PublishedCorrection[]; total: number; shown: number }> {
    const { items, total } = await this.corrections.list({ language: input.language, page: 1, pageSize: CORRECTIONS_PAGE_SIZE * input.page });
    return { items, total, shown: items.length };
  }
}

/** The generated list on the photo credits page (§2.17): every public image in use with its credit. */
export class ListImageCredits {
  constructor(private readonly credits: ImageCredits) {}

  execute(input: { language: Language }): Promise<ImageCredit[]> {
    return this.credits.list(input.language);
  }
}
