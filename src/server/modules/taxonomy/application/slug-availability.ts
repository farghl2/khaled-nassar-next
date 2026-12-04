import { SlugReservedError, SlugTakenError } from "../domain/taxonomy-errors";
import type { SlugRedirects, TaxonomySlugKind } from "./ports/slug-redirects.port";

type SlugOwnerRepository = { slugExists(slug: string, excludeId?: string): Promise<boolean> };

export type SlugProblem = "taken" | "reserved" | null;

/**
 * A slug is free when no other row of its kind has it (deleted and merged rows count) and it doesn't
 * redirect somewhere, except to the entity itself (`own`: taking back its own earlier slug).
 */
export async function slugProblem(
  kind: TaxonomySlugKind,
  slug: string,
  rows: SlugOwnerRepository,
  redirects: SlugRedirects,
  own?: { id: string; currentSlug: string },
): Promise<SlugProblem> {
  if (await rows.slugExists(slug, own?.id)) return "taken";
  if (await redirects.isReserved(kind, slug, own?.currentSlug)) return "reserved";
  return null;
}

export async function assertSlugFree(...args: Parameters<typeof slugProblem>): Promise<void> {
  const problem = await slugProblem(...args);
  if (problem === "taken") throw new SlugTakenError();
  if (problem === "reserved") throw new SlugReservedError();
}
