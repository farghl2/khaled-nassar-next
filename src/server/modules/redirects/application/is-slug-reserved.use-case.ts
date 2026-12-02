import { SITE_LANGUAGES, slugPath, type SlugKind } from "../domain/redirect-paths";
import type { RedirectRepository } from "../domain/redirect-repository";

/**
 * A slug that redirects somewhere stays reserved for its kind (URLs and slugs). It is free only for the
 * entity it already redirects to: pass that entity's `currentSlug` when it is taking back an earlier slug.
 */
export class IsSlugReserved {
  constructor(private readonly redirects: RedirectRepository) {}

  async execute(input: { kind: SlugKind; slug: string; currentSlug?: string }): Promise<boolean> {
    for (const language of SITE_LANGUAGES) {
      const redirect = await this.redirects.findByFromPath(slugPath(input.kind, language, input.slug));
      if (!redirect) continue;
      const ownPath = input.currentSlug ? slugPath(input.kind, language, input.currentSlug) : null;
      if (redirect.toPath !== ownPath) return true;
    }
    return false;
  }
}
