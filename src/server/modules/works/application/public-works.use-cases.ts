import { ABOUT_WORKS_LIMIT, type WorkKind } from "@/shared/vocabulary/works";
import type { Language } from "../domain/bilingual-text";
import type { ReviewRepository, WorkRepository } from "../domain/repositories";
import type { Work } from "../domain/work";
import type { WorkMedia } from "./ports/works-ports";
import { publicReview, publicWork, type PublicReview, type PublicWork } from "./work-views";

async function toPublic(works: readonly Work[], language: Language, media: WorkMedia): Promise<PublicWork[]> {
  const covers = await media.covers(works.flatMap((work) => (work.props.coverMediaId ? [work.props.coverMediaId] : [])));
  return works.map((work) => publicWork(work, language, covers));
}

/** The works page (R-WORK-01): visible works, featured first, then the journalist's order; optional filters. */
export class ListPublicWorks {
  constructor(
    private readonly works: WorkRepository,
    private readonly media: WorkMedia,
  ) {}

  async execute(input: { language: Language; kind?: WorkKind; bookLanguage?: Language }): Promise<{ works: PublicWork[]; total: number }> {
    const [shown, all] = await Promise.all([
      this.works.listVisible({ ...(input.kind ? { kind: input.kind } : {}), ...(input.bookLanguage ? { bookLanguage: input.bookLanguage } : {}) }),
      input.kind || input.bookLanguage ? this.works.listVisible({}) : null,
    ]);
    return { works: await toPublic(shown, input.language, this.media), total: (all ?? shown).length };
  }
}

/** The About page's "Works I proofread" (spec 10 §2.4): up to 6 featured, or the first 6 visible if none is. */
export class ListAboutWorks {
  constructor(
    private readonly works: WorkRepository,
    private readonly media: WorkMedia,
  ) {}

  async execute(input: { language: Language }): Promise<{ works: PublicWork[]; total: number }> {
    const visible = await this.works.listVisible({});
    const featured = visible.filter((work) => work.props.isFeatured);
    const chosen = (featured.length > 0 ? featured : visible).slice(0, ABOUT_WORKS_LIMIT);
    return { works: await toPublic(chosen, input.language, this.media), total: visible.length };
  }
}

/** "What they say" (R-WORK-02): visible reviews only (so with permission), pinned first, then the order. */
export class ListPublicReviews {
  constructor(
    private readonly reviews: ReviewRepository,
    private readonly works: WorkRepository,
  ) {}

  async execute(input: { language: Language; limit?: number }): Promise<PublicReview[]> {
    const [reviews, works] = await Promise.all([this.reviews.listVisible(input.limit), this.works.listAll()]);
    const byId = new Map(works.map((work) => [work.id, work]));
    return reviews.map((review) => publicReview(review, input.language, byId));
  }
}
