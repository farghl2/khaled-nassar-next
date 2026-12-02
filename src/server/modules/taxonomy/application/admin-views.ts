import type { Section } from "../domain/section";
import type { Tag, TagKind } from "../domain/tag";
import { NO_ARTICLES, type ArticleCounts } from "./ports/article-taxonomy-usage.port";

/** What the dashboard gets for a section or tag (spec 04 §5 shapes). */
export type AdminArticleCount = { total: number; publishedAr: number; publishedEn: number };

export type SectionAdmin = {
  id: string;
  slug: string;
  nameAr: string;
  nameEn: string;
  descriptionAr: string | null;
  descriptionEn: string | null;
  menuPosition: number;
  articleCount: AdminArticleCount;
  createdAt: Date;
  updatedAt: Date;
};

export type TagAdmin = {
  id: string;
  slug: string;
  kind: TagKind;
  nameAr: string;
  nameEn: string;
  wikidataId: string | null;
  articleCount: AdminArticleCount;
  createdAt: Date;
  updatedAt: Date;
};

export function toAdminCount(counts: ArticleCounts | undefined): AdminArticleCount {
  const c = counts ?? NO_ARTICLES;
  return { total: c.total, publishedAr: c.published.ar, publishedEn: c.published.en };
}

export function toSectionAdmin(section: Section, counts?: ArticleCounts): SectionAdmin {
  const p = section.props;
  return {
    id: p.id,
    slug: p.slug,
    nameAr: p.nameAr,
    nameEn: p.nameEn,
    descriptionAr: p.descriptionAr,
    descriptionEn: p.descriptionEn,
    menuPosition: p.menuPosition,
    articleCount: toAdminCount(counts),
    createdAt: p.createdAt,
    updatedAt: p.updatedAt,
  };
}

export function toTagAdmin(tag: Tag, counts?: ArticleCounts): TagAdmin {
  const p = tag.props;
  return {
    id: p.id,
    slug: p.slug,
    kind: p.kind,
    nameAr: p.nameAr,
    nameEn: p.nameEn,
    wikidataId: p.wikidataId,
    articleCount: toAdminCount(counts),
    createdAt: p.createdAt,
    updatedAt: p.updatedAt,
  };
}
