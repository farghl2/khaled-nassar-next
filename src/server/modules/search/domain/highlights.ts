import { normalizeForSearch } from "./normalize-for-search";

/** A run of the title to mark: `[start, end)` in the original text. */
export type Highlight = [number, number];

/**
 * Which words of a title match the search (spec 09 §4 SearchHit): `ts_headline` would mark the normalised
 * text, which readers never see, so each original word is normalised here and compared with the term's words.
 */
export function highlightsIn(title: string, words: readonly string[]): Highlight[] {
  if (words.length === 0) return [];
  const result: Highlight[] = [];
  for (const match of title.matchAll(/\S+/g)) {
    const tokens = normalizeForSearch(match[0]).split(" ").filter(Boolean);
    if (tokens.some((token) => words.some((word) => token.startsWith(word)))) result.push([match.index, match.index + match[0].length]);
  }
  return result;
}
