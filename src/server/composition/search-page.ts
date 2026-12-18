import "server-only";
import { SearchTermTooShortError, type SearchContentResult, type SearchPeriod } from "@/server/modules/search";
import { RateLimitedError } from "@/server/platform/errors/application-errors";
import { clientIpFromHeaders, hasStaffSessionCookie } from "@/server/platform/http/public-request";
import { useCases } from "./composition-root";

/** "ar" | "en": server layers don't import shared/config (ADR 011). */
type Language = "ar" | "en";

export type SearchRequest = {
  q: string;
  language: Language;
  sectionId?: string;
  type?: string;
  period?: SearchPeriod;
  page?: number;
  /** The request's headers: the rate limit's key (IP), the bot check and the staff cookie check (A-STATS-11). */
  headers: Pick<Headers, "get">;
};

export type SearchOutcome =
  | { kind: "too_short" }
  | { kind: "rate_limited" }
  | { kind: "error" }
  | { kind: "results"; result: SearchContentResult; suggestions: { name: string; path: string }[] };

const SUGGESTIONS = 5;

/**
 * Not a `public-*.ts` loader on purpose: those are all "use cache", and search must never be cached.
 * The search page's one call (spec 09 §4, §3.6): 60 searches a minute per hashed IP, then SearchContent,
 * then the search log for the first page. Never cached: results depend on the term and the log on the
 * reader. There is no public search API (ADR 001); the page calls this on the server.
 */
export async function runSearch(request: SearchRequest): Promise<SearchOutcome> {
  try {
    await useCases.publicFormGuard().limitSearch({ ip: clientIpFromHeaders(request.headers) });
    const result = await useCases.searchContent().execute({
      q: request.q,
      language: request.language,
      ...(request.sectionId ? { sectionId: request.sectionId } : {}),
      ...(request.type ? { type: request.type } : {}),
      ...(request.period ? { period: request.period } : {}),
      ...(request.page ? { page: request.page } : {}),
    });
    if ((request.page ?? 1) === 1) {
      // The log must never break the page.
      await useCases
        .recordSearch()
        .execute({ term: result.term, language: request.language, resultsCount: result.total, userAgent: request.headers.get("user-agent"), hasStaffCookie: hasStaffSessionCookie(request.headers.get("cookie")) })
        .catch((error: unknown) => console.error("[search] could not record the search", error));
    }
    const nothing = result.total === 0 && result.closeMatches.length === 0;
    const suggestions = nothing ? await useCases.storyFileSuggestions().active(request.language, SUGGESTIONS).catch(() => []) : [];
    return { kind: "results", result, suggestions };
  } catch (error) {
    if (error instanceof SearchTermTooShortError) return { kind: "too_short" };
    if (error instanceof RateLimitedError) return { kind: "rate_limited" };
    console.error("[search] search failed", error);
    return { kind: "error" };
  }
}
