import type { BriefRepository } from "../domain/brief-repository";
import { formatBriefDate } from "../domain/brief-whatsapp-text";

const WORD = { ar: "الموجز", en: "Brief" } as const;

/**
 * How the media library names a brief that uses a file (spec 06 "Needs from other specs", media):
 * "Used in: الموجز · 2 ديسمبر 2026", in the brief's own language, linking to the brief's editor.
 * The composition root plugs it into the media module's OwnerLabels for owner type `daily_brief`.
 */
export class BriefMediaLabels {
  constructor(private readonly briefs: BriefRepository) {}

  async labels(briefIds: readonly string[]): Promise<Map<string, { title: string; href: string }>> {
    const found = await Promise.all([...new Set(briefIds)].map((id) => this.briefs.findById(id)));
    return new Map(
      found.flatMap((brief) => {
        if (!brief) return [];
        const { id, language, briefDate } = brief.props;
        return [[id, { title: `${WORD[language]} · ${formatBriefDate(briefDate, language)}`, href: `/dashboard/brief/${id}` }] as const];
      }),
    );
  }
}
