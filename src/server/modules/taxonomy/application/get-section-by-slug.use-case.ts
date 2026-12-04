import type { SectionRepository } from "../domain/section-repository";
import { toSectionDetailView, type SectionDetailView } from "./taxonomy-views";

/** For the section page: null (not an error) when there is no live section, so the page can look for a redirect. */
export class GetSectionBySlug {
  constructor(private readonly sections: SectionRepository) {}

  async execute(input: { slug: string }): Promise<SectionDetailView | null> {
    const section = await this.sections.findBySlug(input.slug);
    return section?.isLive ? toSectionDetailView(section) : null;
  }
}
