import type { SectionRepository } from "../domain/section-repository";
import { SectionNotFoundError } from "../domain/taxonomy-errors";
import { toSectionView, type SectionView } from "./taxonomy-views";

/** For spec 03: the section an article is saved into must be live. Spec 03 maps the error to its sectionId field. */
export class AssertSectionExists {
  constructor(private readonly sections: SectionRepository) {}

  async execute(input: { sectionId: string }): Promise<SectionView> {
    const section = await this.sections.findById(input.sectionId);
    if (!section?.isLive) throw new SectionNotFoundError();
    return toSectionView(section);
  }
}
