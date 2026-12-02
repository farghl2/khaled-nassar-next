import { z } from "zod";
import { SLUG_MAX_LENGTH } from "@/shared/vocabulary/slug";
import { articleCountContract } from "./sections.contract";

/** Tags API (spec 04 §5). Names and slugs are checked again by the domain. */
export const TAG_KIND_VALUES = ["person", "organisation", "place", "topic"] as const;
export const tagKindContract = z.enum(TAG_KIND_VALUES).meta({ id: "TagKind" });

const name = z.string().trim().min(2).max(60);
const slug = z.string().trim().min(1).max(SLUG_MAX_LENGTH * 2);
const wikidataId = z.string().trim().max(20).nullable();

export const tagAdminContract = z
  .object({
    id: z.uuid(),
    slug: z.string(),
    kind: tagKindContract,
    nameAr: z.string(),
    nameEn: z.string(),
    wikidataId: z.string().nullable(),
    articleCount: articleCountContract,
    createdAt: z.iso.datetime(),
    updatedAt: z.iso.datetime(),
  })
  .meta({ id: "TagAdmin" });

export const tagSuggestionContract = z
  .object({ id: z.uuid(), slug: z.string(), kind: tagKindContract, nameAr: z.string(), nameEn: z.string(), articleCount: z.number().int().nonnegative() })
  .meta({ id: "TagSuggestion" });

export const createTagRequestContract = z
  .object({ nameAr: name, nameEn: name, kind: tagKindContract.default("topic"), slug, wikidataId: wikidataId.optional() })
  .meta({ id: "CreateTagRequest" });

export const updateTagRequestContract = z
  .object({ nameAr: name.optional(), nameEn: name.optional(), kind: tagKindContract.optional(), slug: slug.optional(), wikidataId: wikidataId.optional() })
  .meta({ id: "UpdateTagRequest" });

export const listTagsQueryContract = z.object({
  q: z.string().trim().max(60).optional(),
  kind: tagKindContract.optional(),
  sort: z.enum(["name", "mostUsed", "newest"]).default("name"),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(50).default(24),
});

export const suggestTagsQueryContract = z.object({
  q: z.string().trim().min(1).max(60),
  limit: z.coerce.number().int().min(1).max(10).default(8),
  excludeIds: z
    .string()
    .optional()
    .transform((value) => (value ? value.split(",").filter(Boolean) : []))
    .pipe(z.array(z.uuid()).max(50)),
});

export const tagResponseContract = z.object({ data: tagAdminContract });
export const tagsListResponseContract = z.object({
  data: z.array(tagAdminContract),
  meta: z.object({ page: z.number().int(), pageSize: z.number().int(), total: z.number().int() }),
});
export const tagSuggestionsResponseContract = z.object({ data: z.array(tagSuggestionContract) });

export type TagKindDto = z.infer<typeof tagKindContract>;
export type TagAdminDto = z.infer<typeof tagAdminContract>;
export type TagSuggestionDto = z.infer<typeof tagSuggestionContract>;
export type CreateTagRequestDto = z.input<typeof createTagRequestContract>;
export type UpdateTagRequestDto = z.infer<typeof updateTagRequestContract>;
export type ListTagsQueryDto = z.input<typeof listTagsQueryContract>;

export const mergeTagsRequestContract = z.object({ mergeTagId: z.uuid(), keepTagId: z.uuid() }).meta({ id: "MergeTagsRequest" });
export const mergeTagsResponseContract = z.object({ data: z.object({ keptTag: tagAdminContract, movedArticleCount: z.number().int().nonnegative() }) });
export const deleteTagResponseContract = z.object({ data: z.object({ removedFromArticleCount: z.number().int().nonnegative() }) });

export type MergeTagsRequestDto = z.infer<typeof mergeTagsRequestContract>;
