// Public surface of the taxonomy module (sections and tags, spec 04). Other modules import only from here.
// Importing it also registers its routes in the OpenAPI document.
import "./http/taxonomy.openapi";

export { AssertSectionExists } from "./application/assert-section-exists.use-case";
export { ResolveTags } from "./application/resolve-tags.use-case";
export { GetSectionBySlug } from "./application/get-section-by-slug.use-case";
export { GetTagBySlug } from "./application/get-tag-by-slug.use-case";
export { ListPublicSections } from "./application/list-public-sections.use-case";
export { ListTaxonomySitemapEntries, type SitemapEntry } from "./application/list-taxonomy-sitemap-entries.use-case";
export type { SectionView, SectionDetailView, TagView, PublicSection } from "./application/taxonomy-views";
// The articles module implements this port (spec 04 §2.3); until it does, NullArticleTaxonomyUsage stands in.
export type { ArticleTaxonomyUsage, ArticleCounts } from "./application/ports/article-taxonomy-usage.port";
export { NullArticleTaxonomyUsage } from "./infrastructure/null-article-taxonomy-usage";
export { SectionNotFoundError, TagsNotFoundError } from "./domain/taxonomy-errors";
export { TAG_KINDS, type TagKind } from "./domain/tag";
export type { SlugRedirects, TaxonomySlugKind } from "./application/ports/slug-redirects.port";
export {
  createCheckSlugHandler,
  createCreateSectionHandler,
  createDeleteSectionHandler,
  createGetSectionHandler,
  createListSectionsHandler,
  createMoveAndDeleteSectionHandler,
  createReorderSectionsHandler,
  createUpdateSectionHandler,
} from "./http/sections.routes";
export { createCreateTagHandler, createDeleteTagHandler, createMergeTagsHandler, createGetTagHandler, createListTagsHandler, createSuggestTagsHandler, createUpdateTagHandler } from "./http/tags.routes";
