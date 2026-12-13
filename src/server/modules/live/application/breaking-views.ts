import type { BreakingAlert } from "../domain/breaking-alert";
import type { Language } from "../domain/home-pin";
import type { LeadStoryArticleCard, LiveCoverageLookup, LiveCoverageSummary, PublishedArticles, StaffNames } from "./ports/live-ports";

/** What the breaking use cases answer (spec 06 §5 "Breaking"). Times are ISO strings. */

export type BreakingAlertView = {
  id: string;
  language: Language;
  articleId: string | null;
  liveCoverageId: string | null;
  /** The article's published title, else the coverage title; null when neither can be shown any more. */
  headline: string | null;
  /** The live page while the coverage is live, else the article; null when neither is public. */
  href: string | null;
  startsAt: string;
  endsAt: string;
  isActive: boolean;
  /** null when the system started it (a scheduled breaking article) or the person was removed. */
  createdBy: { id: string; name: string } | null;
};

/** The banner readers see (spec 06 §5 public route). */
export type PublicBreakingView = { id: string; headline: string; href: string; publishedAt: string; endsAt: string };

type Target = { headline: string | null; href: string | null; publishedAt: Date | null };

/**
 * Headline and link are not stored (spec 06 §3.2): they come from the article's published title and the
 * coverage, read when the banner is shown, so an unpublished article never shows on the banner.
 */
export class BreakingViews {
  constructor(
    private readonly articles: PublishedArticles,
    private readonly coverages: LiveCoverageLookup,
    private readonly staff: StaffNames,
  ) {}

  async views(alerts: readonly BreakingAlert[], now: Date): Promise<BreakingAlertView[]> {
    const targets = await this.targets(alerts);
    const creators = alerts.flatMap((alert) => (alert.props.createdBy ? [alert.props.createdBy] : []));
    const names = creators.length > 0 ? await this.staff.names(creators) : new Map<string, string>();
    return alerts.map((alert) => {
      const p = alert.props;
      const target = targets.get(p.id) ?? { headline: null, href: null, publishedAt: null };
      const name = p.createdBy ? names.get(p.createdBy) : undefined;
      return {
        id: p.id,
        language: p.language,
        articleId: p.articleId,
        liveCoverageId: p.liveCoverageId,
        headline: target.headline,
        href: target.href,
        startsAt: p.startsAt.toISOString(),
        endsAt: p.endsAt.toISOString(),
        isActive: alert.isActiveAt(now),
        createdBy: p.createdBy && name ? { id: p.createdBy, name } : null,
      };
    });
  }

  async view(alert: BreakingAlert, now: Date): Promise<BreakingAlertView> {
    const [view] = await this.views([alert], now);
    return view!;
  }

  /** The reader's banner, or null when its article is no longer published and no live coverage stands in. */
  async publicView(alert: BreakingAlert): Promise<PublicBreakingView | null> {
    const target = (await this.targets([alert])).get(alert.id);
    if (!target?.headline || !target.href) return null;
    return {
      id: alert.id,
      headline: target.headline,
      href: target.href,
      publishedAt: (target.publishedAt ?? alert.props.startsAt).toISOString(),
      endsAt: alert.props.endsAt.toISOString(),
    };
  }

  private async targets(alerts: readonly BreakingAlert[]): Promise<Map<string, Target>> {
    const cards = new Map<string, LeadStoryArticleCard>();
    for (const language of ["ar", "en"] as const) {
      const ids = [...new Set(alerts.filter((alert) => alert.props.language === language && alert.props.articleId).map((alert) => alert.props.articleId!))];
      if (ids.length === 0) continue;
      for (const card of await this.articles.cardsByIds({ ids, language })) cards.set(`${language}:${card.articleId}`, card);
    }
    const coverageIds = [...new Set(alerts.flatMap((alert) => (alert.props.liveCoverageId ? [alert.props.liveCoverageId] : [])))];
    const coverages = new Map<string, LiveCoverageSummary>((coverageIds.length > 0 ? await this.coverages.byIds(coverageIds) : []).map((coverage) => [coverage.id, coverage]));

    const result = new Map<string, Target>();
    for (const alert of alerts) {
      const { language, articleId, liveCoverageId } = alert.props;
      const card = articleId ? cards.get(`${language}:${articleId}`) : undefined;
      const found = liveCoverageId ? coverages.get(liveCoverageId) : undefined;
      const coverage = found?.language === language ? found : undefined;
      const href = coverage?.status === "live" ? `/${language}/live/${coverage.slug}` : card ? `/${language}/articles/${card.slug}` : null;
      result.set(alert.id, { headline: card?.title ?? coverage?.title ?? null, href, publishedAt: card?.publishedAt ?? null });
    }
    return result;
  }
}
