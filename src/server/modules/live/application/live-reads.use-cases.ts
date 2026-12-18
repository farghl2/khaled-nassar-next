import { InvalidInputError } from "@/server/platform/errors/application-errors";
import { requirePermission, type Actor } from "@/server/platform/permissions/actor";
import type { Language } from "../domain/home-pin";
import type { LiveStatus } from "../domain/live-coverage";
import type { LiveCoverageRepository, LiveUpdateCursor } from "../domain/live-coverage-repository";
import { coverageView, loadCoverage, updateViews, type LiveCoverageView, type LiveUpdateView } from "./live-views";
import { MANAGE_LIVE } from "./permissions";
import type { LiveMedia, PublishedArticles } from "./ports/live-ports";

/** Updates per page, on the console and the public page (spec 06 §4.2). */
export const LIVE_PAGE_SIZE = 50;

/** Older updates start after this one; an unknown id is a bad cursor. */
async function cursorOf(coverages: LiveCoverageRepository, coverageId: string, before: string | undefined): Promise<LiveUpdateCursor | undefined> {
  if (!before) return undefined;
  const update = await coverages.findUpdate(coverageId, before);
  if (!update) throw new InvalidInputError("VALIDATION_FAILED", "Some fields are not valid", { before: ["invalid"] });
  return { postedAt: update.props.postedAt, id: update.id };
}

export type LiveListItem = LiveCoverageView & { updatesCount: number };

/** "Live coverages" in the dashboard: newest start first, with update counts. */
export class ListLiveCoverages {
  constructor(private readonly coverages: LiveCoverageRepository) {}

  async execute(actor: Actor, input: { status?: LiveStatus; language?: Language; page?: number; pageSize?: number }) {
    requirePermission(actor, MANAGE_LIVE);
    const page = input.page ?? 1;
    const pageSize = input.pageSize ?? 20;
    const { items, total } = await this.coverages.list({ status: input.status, language: input.language, page, pageSize });
    return { items: items.map(({ coverage, updates }): LiveListItem => ({ ...coverageView(coverage), updatesCount: updates })), meta: { page, pageSize, total } };
  }
}

export type LiveConsoleView = LiveCoverageView & { updates: LiveUpdateView[]; hasOlder: boolean };

/** The coverage console: the coverage and its updates, newest first, 50 at a time. */
export class GetLiveCoverage {
  constructor(
    private readonly coverages: LiveCoverageRepository,
    private readonly media: LiveMedia,
  ) {}

  async execute(actor: Actor, input: { id: string; before?: string }): Promise<LiveConsoleView> {
    requirePermission(actor, MANAGE_LIVE);
    const coverage = await loadCoverage(this.coverages, input.id);
    const before = await cursorOf(this.coverages, coverage.id, input.before);
    const { items, hasOlder } = await this.coverages.listUpdates(coverage.id, { before, limit: LIVE_PAGE_SIZE });
    return { ...coverageView(coverage), updates: await updateViews(this.media, items, coverage.props.language), hasOlder };
  }
}

export type PublicLiveView = {
  id: string;
  slug: string;
  language: Language;
  status: LiveStatus;
  title: string;
  pinnedSummary: string;
  summaryUpdatedAt: string;
  startedAt: string;
  endedAt: string | null;
  /** What readers poll on (the ETag): moves with every change. */
  version: string;
  updates: LiveUpdateView[];
  hasOlder: boolean;
  /** The article the coverage started from, while it is published in this language. */
  article: { slug: string; title: string } | null;
};

/**
 * The public live page and its polling endpoint (R-LIVE-02, spec 06 §4.2). Another language answers
 * `{ otherLanguage }` so the page can show "only in Arabic"; an unknown slug answers null.
 */
export class GetPublicLiveCoverage {
  constructor(
    private readonly coverages: LiveCoverageRepository,
    private readonly media: LiveMedia,
    private readonly articles: PublishedArticles,
  ) {}

  async execute(input: { slug: string; language: Language; before?: string; limit?: number }): Promise<{ live: PublicLiveView } | { otherLanguage: Language } | null> {
    const coverage = await this.coverages.findBySlug(input.slug);
    if (!coverage) return null;
    if (coverage.props.language !== input.language) return { otherLanguage: coverage.props.language };
    const limit = Math.min(Math.max(input.limit ?? LIVE_PAGE_SIZE, 1), LIVE_PAGE_SIZE);
    const before = await cursorOf(this.coverages, coverage.id, input.before);
    const { items, hasOlder } = await this.coverages.listUpdates(coverage.id, { before, limit });
    const [card] = coverage.props.articleId ? await this.articles.cardsByIds({ ids: [coverage.props.articleId], language: input.language }) : [];
    const p = coverage.props;
    return {
      live: {
        id: p.id,
        slug: p.slug,
        language: p.language,
        status: p.status,
        title: p.title,
        pinnedSummary: p.pinnedSummary,
        summaryUpdatedAt: p.summaryUpdatedAt.toISOString(),
        startedAt: p.startedAt.toISOString(),
        endedAt: p.endedAt?.toISOString() ?? null,
        version: p.updatedAt.toISOString(),
        updates: await updateViews(this.media, items, p.language),
        hasOlder,
        article: card ? { slug: card.slug, title: card.title } : null,
      },
    };
  }
}

/** Every live page of a language for the sitemap; last modified is the coverage's version. */
export class ListLiveSitemapEntries {
  constructor(private readonly coverages: LiveCoverageRepository) {}

  async execute(input: { language: Language }): Promise<{ path: string; lastModified: string }[]> {
    const items = await this.coverages.listForSitemap(input.language);
    return items.map((coverage) => ({ path: coverageView(coverage).href, lastModified: coverage.props.updatedAt.toISOString() }));
  }
}
