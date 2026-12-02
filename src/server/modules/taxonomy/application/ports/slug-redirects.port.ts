/**
 * The redirects this module needs (spec 04 §2.4), implemented in the composition root with the
 * redirects module. Runs inside the caller's transaction.
 */
export type TaxonomySlugKind = "sections" | "tags";

export interface SlugRedirects {
  /** Old slug redirects to the new one in both languages. */
  add(kind: TaxonomySlugKind, oldSlug: string, newSlug: string, actorId: string | null): Promise<void>;
  /** True when the slug redirects somewhere other than `currentSlug` (the entity's own path). */
  isReserved(kind: TaxonomySlugKind, slug: string, currentSlug?: string): Promise<boolean>;
}
