import { parseSlug } from "./slug";
import { CannotMergeTagError, InvalidWikidataIdError, TagNotFoundError } from "./taxonomy-errors";
import { cleanName, nameKeys, type SlugChange } from "./text-fields";

export const TAG_KINDS = ["person", "organisation", "place", "topic"] as const;
export type TagKind = (typeof TAG_KINDS)[number];

export const TAG_NAME_MIN = 2;
export const TAG_NAME_MAX = 60;
const WIKIDATA_ID = /^Q[1-9][0-9]{0,9}$/;

export interface TagProps {
  id: string;
  slug: string;
  kind: TagKind;
  nameAr: string;
  nameEn: string;
  nameArKey: string;
  nameEnKey: string;
  searchText: string;
  wikidataId: string | null;
  mergedIntoId: string | null;
  mergedAt: Date | null;
  deletedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface TagChanges {
  slug?: string;
  kind?: TagKind;
  nameAr?: string;
  nameEn?: string;
  wikidataId?: string | null;
}

function cleanWikidataId(value: string | null | undefined): string | null {
  const trimmed = value?.trim() ?? "";
  if (!trimmed) return null;
  if (!WIKIDATA_ID.test(trimmed)) throw new InvalidWikidataIdError();
  return trimmed;
}

function withDerived(props: Omit<TagProps, "nameArKey" | "nameEnKey" | "searchText">): TagProps {
  const keys = nameKeys(props.nameAr, props.nameEn);
  return { ...props, ...keys, searchText: `${keys.nameArKey} ${keys.nameEnKey} ${props.slug}` };
}

/** A tag: a person, organisation, place or topic (A-TAX-02, spec 04 §3.4). Merged and deleted are final. */
export class Tag {
  constructor(public props: TagProps) {}

  static create(input: {
    id: string;
    slug: string;
    kind?: TagKind;
    nameAr: string;
    nameEn: string;
    wikidataId?: string | null;
    now: Date;
  }): Tag {
    return new Tag(
      withDerived({
        id: input.id,
        slug: parseSlug(input.slug),
        kind: input.kind ?? "topic",
        nameAr: cleanName("nameAr", input.nameAr, TAG_NAME_MIN, TAG_NAME_MAX),
        nameEn: cleanName("nameEn", input.nameEn, TAG_NAME_MIN, TAG_NAME_MAX),
        wikidataId: cleanWikidataId(input.wikidataId),
        mergedIntoId: null,
        mergedAt: null,
        deletedAt: null,
        createdAt: input.now,
        updatedAt: input.now,
      }),
    );
  }

  get isLive(): boolean {
    return this.props.deletedAt === null && this.props.mergedIntoId === null;
  }

  update(changes: TagChanges, now: Date): { slugChange: SlugChange } {
    if (!this.isLive) throw new TagNotFoundError();
    const next = { ...this.props };
    if (changes.kind !== undefined) next.kind = changes.kind;
    if (changes.nameAr !== undefined) next.nameAr = cleanName("nameAr", changes.nameAr, TAG_NAME_MIN, TAG_NAME_MAX);
    if (changes.nameEn !== undefined) next.nameEn = cleanName("nameEn", changes.nameEn, TAG_NAME_MIN, TAG_NAME_MAX);
    if (changes.wikidataId !== undefined) next.wikidataId = cleanWikidataId(changes.wikidataId);
    let slugChange: SlugChange = null;
    if (changes.slug !== undefined && changes.slug !== this.props.slug) {
      next.slug = parseSlug(changes.slug);
      slugChange = { from: this.props.slug, to: next.slug };
    }
    this.props = withDerived({ ...next, updatedAt: now });
    return { slugChange };
  }

  /** Merges this tag into `kept`. The kept tag takes this tag's Wikidata id only if it has none. */
  mergeInto(kept: Tag, now: Date): void {
    if (kept.props.id === this.props.id || !this.isLive || !kept.isLive) throw new CannotMergeTagError();
    if (!kept.props.wikidataId && this.props.wikidataId) {
      kept.props = { ...kept.props, wikidataId: this.props.wikidataId, updatedAt: now };
    }
    this.props = { ...this.props, mergedIntoId: kept.props.id, mergedAt: now, updatedAt: now };
  }

  markDeleted(now: Date): void {
    if (!this.isLive) throw new TagNotFoundError();
    this.props = { ...this.props, deletedAt: now, updatedAt: now };
  }
}
