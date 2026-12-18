import { InvalidInputError } from "@/server/platform/errors/application-errors";
import { normalizeForSearch } from "./normalize-for-search";

/** Fewer than 2 letters after normalising: the page shows "Type at least 2 letters" and logs nothing. */
export class SearchTermTooShortError extends InvalidInputError {
  constructor() {
    super("SEARCH_TERM_TOO_SHORT", "Type at least 2 letters", { q: ["too_short"] });
  }
}

export const MAX_TERM_LENGTH = 100;
const MAX_WORDS = 10;

/**
 * What a reader typed, ready for the engine (spec 09 §3.8): normalised with the search rules, cut to
 * 100 characters, at most 10 words. Every word must match; the last one also matches as a prefix,
 * so a half-typed word still finds results.
 */
export type SearchTerm = { raw: string; normalized: string; words: string[] };

export function parseSearchTerm(input: string): SearchTerm {
  const raw = input.trim().slice(0, MAX_TERM_LENGTH);
  const normalized = normalizeForSearch(raw);
  const words = normalized
    .split(" ")
    .map((word) => word.replace(/[^\p{L}\p{N}]/gu, ""))
    .filter(Boolean)
    .slice(0, MAX_WORDS);
  if (words.join("").length < 2) throw new SearchTermTooShortError();
  return { raw, normalized: words.join(" "), words };
}
