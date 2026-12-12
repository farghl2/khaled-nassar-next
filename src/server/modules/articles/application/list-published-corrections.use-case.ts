import type { CorrectionRepository, PublishedCorrectionRow } from "../domain/article-repository";
import type { Language } from "../domain/working-copy";

/**
 * The corrections log (R-PAGE-03): every correction of an article published in the language, newest
 * first. Public: spec 08's /{lang}/corrections reads it inside `"use cache"` with the language's article
 * list tag, which every publish, correction and rewording refreshes.
 */
export class ListPublishedCorrections {
  constructor(private readonly corrections: CorrectionRepository) {}

  execute(input: { language: Language; page: number; pageSize: number }): Promise<{ items: PublishedCorrectionRow[]; total: number }> {
    return this.corrections.listPublished(input);
  }
}
