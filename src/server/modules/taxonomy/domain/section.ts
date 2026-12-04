import { parseSlug } from "./slug";
import { SectionNotFoundError, SectionOrderStaleError } from "./taxonomy-errors";
import { cleanName, cleanOptional, nameKeys, type SlugChange } from "./text-fields";

export const SECTION_NAME_MIN = 2;
export const SECTION_NAME_MAX = 40;
export const SECTION_DESCRIPTION_MAX = 300;

export interface SectionProps {
  id: string;
  slug: string;
  nameAr: string;
  nameEn: string;
  nameArKey: string;
  nameEnKey: string;
  descriptionAr: string | null;
  descriptionEn: string | null;
  menuPosition: number;
  deletedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface SectionChanges {
  slug?: string;
  nameAr?: string;
  nameEn?: string;
  descriptionAr?: string | null;
  descriptionEn?: string | null;
}

/** A section of the site (A-TAX-01, spec 04 §3.3). Deleting keeps the row so its slug stays reserved. */
export class Section {
  constructor(public props: SectionProps) {}

  static create(input: {
    id: string;
    slug: string;
    nameAr: string;
    nameEn: string;
    descriptionAr?: string | null;
    descriptionEn?: string | null;
    menuPosition: number;
    now: Date;
  }): Section {
    const nameAr = cleanName("nameAr", input.nameAr, SECTION_NAME_MIN, SECTION_NAME_MAX);
    const nameEn = cleanName("nameEn", input.nameEn, SECTION_NAME_MIN, SECTION_NAME_MAX);
    return new Section({
      id: input.id,
      slug: parseSlug(input.slug),
      nameAr,
      nameEn,
      ...nameKeys(nameAr, nameEn),
      descriptionAr: cleanOptional("descriptionAr", input.descriptionAr, SECTION_DESCRIPTION_MAX),
      descriptionEn: cleanOptional("descriptionEn", input.descriptionEn, SECTION_DESCRIPTION_MAX),
      menuPosition: input.menuPosition,
      deletedAt: null,
      createdAt: input.now,
      updatedAt: input.now,
    });
  }

  get isLive(): boolean {
    return this.props.deletedAt === null;
  }

  update(changes: SectionChanges, now: Date): { slugChange: SlugChange } {
    this.assertLive();
    const next = { ...this.props };
    if (changes.nameAr !== undefined) next.nameAr = cleanName("nameAr", changes.nameAr, SECTION_NAME_MIN, SECTION_NAME_MAX);
    if (changes.nameEn !== undefined) next.nameEn = cleanName("nameEn", changes.nameEn, SECTION_NAME_MIN, SECTION_NAME_MAX);
    if (changes.descriptionAr !== undefined) next.descriptionAr = cleanOptional("descriptionAr", changes.descriptionAr, SECTION_DESCRIPTION_MAX);
    if (changes.descriptionEn !== undefined) next.descriptionEn = cleanOptional("descriptionEn", changes.descriptionEn, SECTION_DESCRIPTION_MAX);
    let slugChange: SlugChange = null;
    if (changes.slug !== undefined && changes.slug !== this.props.slug) {
      next.slug = parseSlug(changes.slug);
      slugChange = { from: this.props.slug, to: next.slug };
    }
    this.props = { ...next, ...nameKeys(next.nameAr, next.nameEn), updatedAt: now };
    return { slugChange };
  }

  markDeleted(now: Date): void {
    this.assertLive();
    this.props = { ...this.props, deletedAt: now, updatedAt: now };
  }

  /** Sets positions 1…n in the given order; the ids must be exactly the live sections. */
  static reorder(liveSections: readonly Section[], orderedIds: readonly string[], now: Date): void {
    const byId = new Map(liveSections.map((section) => [section.props.id, section]));
    if (orderedIds.length !== byId.size || new Set(orderedIds).size !== orderedIds.length || orderedIds.some((id) => !byId.has(id))) {
      throw new SectionOrderStaleError();
    }
    orderedIds.forEach((id, index) => {
      const section = byId.get(id)!;
      section.props = { ...section.props, menuPosition: index + 1, updatedAt: now };
    });
  }

  private assertLive(): void {
    if (!this.isLive) throw new SectionNotFoundError();
  }
}
