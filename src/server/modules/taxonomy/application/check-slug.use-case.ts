import { requireAnyPermission, type Actor } from "@/server/platform/permissions/actor";
import { isSlug } from "@/shared/vocabulary/slug";
import type { SectionRepository } from "../domain/section-repository";
import type { TagRepository } from "../domain/tag-repository";
import { CREATE_TAG } from "./permissions";
import type { SlugRedirects, TaxonomySlugKind } from "./ports/slug-redirects.port";
import { slugProblem } from "./slug-availability";

export type SlugCheck = { available: true } | { available: false; reason: "invalid" | "taken" | "reserved" };

/** The live slug check behind the slug field (spec 04 §4). `excludeId` is the section or tag being edited. */
export class CheckSlug {
  constructor(
    private readonly sections: SectionRepository,
    private readonly tags: TagRepository,
    private readonly redirects: SlugRedirects,
  ) {}

  async execute(actor: Actor, input: { kind: TaxonomySlugKind; slug: string; excludeId?: string }): Promise<SlugCheck> {
    requireAnyPermission(actor, CREATE_TAG);
    if (!isSlug(input.slug)) return { available: false, reason: "invalid" };
    const rows = input.kind === "sections" ? this.sections : this.tags;
    const current = input.excludeId ? await rows.findById(input.excludeId) : null;
    const own = current ? { id: current.props.id, currentSlug: current.props.slug } : undefined;
    const problem = await slugProblem(input.kind, input.slug, rows, this.redirects, own);
    return problem ? { available: false, reason: problem } : { available: true };
  }
}
