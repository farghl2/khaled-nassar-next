import type { IdGenerator } from "@/server/platform/ids/id-generator.port";
import { Section } from "../domain/section";
import type { SectionRepository } from "../domain/section-repository";
import { Tag, type TagKind } from "../domain/tag";
import type { TagRepository } from "../domain/tag-repository";

/**
 * Development and e2e data (spec 04 §6): the prototype's four sections and a few tags.
 * Production starts empty; the owner adds sections from the dashboard.
 */
export const SEED_SECTIONS: readonly { slug: string; nameAr: string; nameEn: string }[] = [
  { slug: "local-politics", nameAr: "سياسة محلية", nameEn: "Local politics" },
  { slug: "economy", nameAr: "اقتصاد", nameEn: "Economy" },
  { slug: "society", nameAr: "مجتمع", nameEn: "Society" },
  { slug: "gulf", nameAr: "خليجي", nameEn: "Gulf" },
];

export const SEED_TAGS: readonly { slug: string; nameAr: string; nameEn: string; kind: TagKind; wikidataId?: string }[] = [
  { slug: "ministry-of-information", nameAr: "وزارة الإعلام", nameEn: "Ministry of Information", kind: "organisation" },
  { slug: "council-of-ministers", nameAr: "مجلس الوزراء", nameEn: "Council of Ministers", kind: "organisation" },
  { slug: "national-assembly", nameAr: "مجلس الأمة", nameEn: "National Assembly", kind: "organisation" },
  { slug: "public-authority-for-housing-welfare", nameAr: "المؤسسة العامة للرعاية السكنية", nameEn: "Public Authority for Housing Welfare", kind: "organisation" },
  { slug: "gcc", nameAr: "مجلس التعاون", nameEn: "GCC", kind: "organisation" },
  { slug: "kuwait", nameAr: "الكويت", nameEn: "Kuwait", kind: "place", wikidataId: "Q817" },
  { slug: "digital-platforms", nameAr: "المنصات الرقمية", nameEn: "Digital platforms", kind: "topic" },
  { slug: "electricity", nameAr: "الكهرباء", nameEn: "Electricity", kind: "topic" },
  { slug: "subsidies", nameAr: "الدعوم", nameEn: "Subsidies", kind: "topic" },
  { slug: "oil", nameAr: "النفط", nameEn: "Oil", kind: "topic" },
];

/** Adds the seed rows whose slugs don't exist yet; safe to run again. Returns how many rows it added. */
export async function seedDevelopmentTaxonomy(
  sections: SectionRepository,
  tags: TagRepository,
  ids: IdGenerator,
  now: Date,
): Promise<number> {
  let added = 0;
  for (const seed of SEED_SECTIONS) {
    if (await sections.slugExists(seed.slug)) continue;
    await sections.save(Section.create({ id: ids.newId(), ...seed, menuPosition: await sections.nextMenuPosition(), now }));
    added += 1;
  }
  for (const seed of SEED_TAGS) {
    if (await tags.slugExists(seed.slug)) continue;
    await tags.save(Tag.create({ id: ids.newId(), ...seed, now }));
    added += 1;
  }
  return added;
}
