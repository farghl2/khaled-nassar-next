import type { Section } from "../domain/section";
import type { SectionRepository } from "../domain/section-repository";
import { SectionNameTakenError } from "../domain/taxonomy-errors";

/** Two live sections can't share a name in either language (spec 04 §3.2). */
export async function assertSectionNamesFree(sections: SectionRepository, section: Section): Promise<void> {
  const { id, nameArKey, nameEnKey } = section.props;
  if (await sections.findLiveIdByNameKey("ar", nameArKey, id)) throw new SectionNameTakenError("nameAr");
  if (await sections.findLiveIdByNameKey("en", nameEnKey, id)) throw new SectionNameTakenError("nameEn");
}
