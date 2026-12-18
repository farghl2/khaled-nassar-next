import type { ClockPort } from "@/server/platform/clock/clock.port";
import { highlightsIn, type Highlight } from "../domain/highlights";
import type { SearchKind, SearchLanguage, StoredHit } from "../domain/search-document";
import { MAX_SEARCH_PAGE, periodStart, SEARCH_PAGE_SIZE, type SearchPeriod } from "../domain/search-filters";
import type { SearchIndex } from "../domain/search-index";
import { parseSearchTerm } from "../domain/search-term";
import type { HitImage, SearchHitImages, SearchSectionNames } from "./ports/search-ports";

const SUMMARY_LENGTH = 200;
const CLOSE_MATCHES = 5;

export type SearchHit = {
  kind: SearchKind;
  title: string;
  summary: string;
  path: string;
  publishedAt: string;
  articleType: string | null;
  sectionName: string | null;
  image: HitImage | null;
  /** Runs of the title that match the term, to mark. */
  highlights: Highlight[];
};

export type SearchContentInput = { q: string; language: SearchLanguage; sectionId?: string; type?: string; period?: SearchPeriod; page?: number };

export type SearchContentResult = {
  /** The normalised term, as the search log stores it. */
  term: string;
  items: SearchHit[];
  /** Close titles, only when full-text found nothing. */
  closeMatches: SearchHit[];
  total: number;
  page: number;
  hasMore: boolean;
};

const cut = (text: string) => (text.length > SUMMARY_LENGTH ? `${text.slice(0, SUMMARY_LENGTH - 1).trimEnd()}…` : text);

/**
 * The search page (R-SEARCH-01, spec 09 §4): relevance then recency, section, type and period filters, the
 * first 10 × page results ("Load more", up to page 20), and close title matches when nothing matches.
 * Throws `SearchTermTooShortError` for fewer than 2 letters. There is no public search API (ADR 001).
 */
export class SearchContent {
  constructor(
    private readonly index: SearchIndex,
    private readonly sections: SearchSectionNames,
    private readonly images: SearchHitImages,
    private readonly clock: ClockPort,
  ) {}

  async execute(input: SearchContentInput): Promise<SearchContentResult> {
    const term = parseSearchTerm(input.q);
    const page = Math.min(Math.max(Math.trunc(input.page ?? 1), 1), MAX_SEARCH_PAGE);
    const since = periodStart(input.period ?? "any", this.clock.now());
    const filters = {
      language: input.language,
      ...(input.sectionId ? { sectionId: input.sectionId } : {}),
      ...(input.type ? { articleType: input.type } : {}),
      ...(since ? { since } : {}),
    };
    const { items, total } = await this.index.search({ ...filters, words: term.words, page: 1, pageSize: SEARCH_PAGE_SIZE * page });
    const close = total === 0 ? await this.index.closeMatches({ ...filters, text: term.normalized, limit: CLOSE_MATCHES }) : [];
    const [sectionNames, images] = await Promise.all([this.sections.names(input.language), this.images.forIds(imageIds([...items, ...close]), input.language)]);
    const hit = (stored: StoredHit): SearchHit => ({
      kind: stored.kind,
      title: stored.title,
      summary: cut(stored.summary),
      path: stored.path,
      publishedAt: stored.publishedAt.toISOString(),
      articleType: stored.articleType,
      sectionName: stored.sectionId ? (sectionNames.get(stored.sectionId) ?? null) : null,
      image: stored.imageMediaId ? (images.get(stored.imageMediaId) ?? null) : null,
      highlights: highlightsIn(stored.title, term.words),
    });
    return { term: term.normalized, items: items.map(hit), closeMatches: close.map(hit), total, page, hasMore: total > items.length && page < MAX_SEARCH_PAGE };
  }
}

function imageIds(hits: readonly StoredHit[]): string[] {
  return [...new Set(hits.flatMap((hit) => (hit.imageMediaId ? [hit.imageMediaId] : [])))];
}
