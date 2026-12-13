import { BreakingTargetInvalidError } from "../domain/breaking-errors";
import type { Language } from "../domain/home-pin";
import type { LiveCoverageLookup, PublishedArticles } from "./ports/live-ports";

/** The article type a banner may show (spec 06 §4.2 ShowBreaking, rule 2). */
export const BREAKING_TYPE = "breaking";

/** A breaking article published in the language: anything else can't be on the banner. */
export async function assertBreakingArticle(articles: PublishedArticles, articleId: string, language: Language): Promise<void> {
  const [card] = await articles.cardsByIds({ ids: [articleId], language });
  if (!card || card.type !== BREAKING_TYPE) throw new BreakingTargetInvalidError("articleId");
}

/** A live coverage that is still live, in the banner's language. */
export async function assertLiveCoverage(coverages: LiveCoverageLookup, liveCoverageId: string, language: Language): Promise<void> {
  const [coverage] = await coverages.byIds([liveCoverageId]);
  if (!coverage || coverage.status !== "live" || coverage.language !== language) throw new BreakingTargetInvalidError("liveCoverageId");
}
