import type { IdGenerator } from "@/server/platform/ids/id-generator.port";
import { SITE_LANGUAGES, slugPath, type SlugKind } from "../domain/redirect-paths";
import type { RedirectRepository } from "../domain/redirect-repository";

/**
 * Records that `oldSlug` of a kind now lives at `newSlug`, in both languages (spec 04 §2.4, §2.5; T-SEO-01):
 * the new path stops redirecting (an entity taking back its own earlier slug), every redirect that ended at
 * the old path now ends at the new one (no chains), and the old path redirects to the new one.
 * Used for slug changes, tag merges (old tag → kept tag) and section moves. The caller checks reservation first.
 */
export class AddSlugRedirect {
  constructor(
    private readonly redirects: RedirectRepository,
    private readonly ids: IdGenerator,
  ) {}

  async execute(input: { kind: SlugKind; oldSlug: string; newSlug: string; actorId: string | null }): Promise<void> {
    if (input.oldSlug === input.newSlug) return;
    for (const language of SITE_LANGUAGES) {
      const fromPath = slugPath(input.kind, language, input.oldSlug);
      const toPath = slugPath(input.kind, language, input.newSlug);
      await this.redirects.deleteFrom(toPath);
      await this.redirects.repointTo(fromPath, toPath);
      const existing = await this.redirects.findByFromPath(fromPath);
      await this.redirects.upsert({ id: existing?.id ?? this.ids.newId(), fromPath, toPath, isAutomatic: true, createdBy: input.actorId });
    }
  }
}
