import { z } from "zod";
import { SLUG_MAX_LENGTH } from "@/shared/vocabulary/slug";

/** Sections API (spec 04 §5). Names and slugs are checked again by the domain; these keep bad input out early. */
const name = z.string().trim().min(2).max(40);
const description = z.string().trim().max(300).nullable();
const slug = z.string().trim().min(1).max(SLUG_MAX_LENGTH * 2);

export const articleCountContract = z
  .object({ total: z.number().int().nonnegative(), publishedAr: z.number().int().nonnegative(), publishedEn: z.number().int().nonnegative() })
  .meta({ id: "TaxonomyArticleCount" });

export const sectionAdminContract = z
  .object({
    id: z.uuid(),
    slug: z.string(),
    nameAr: z.string(),
    nameEn: z.string(),
    descriptionAr: z.string().nullable(),
    descriptionEn: z.string().nullable(),
    menuPosition: z.number().int().positive(),
    articleCount: articleCountContract,
    createdAt: z.iso.datetime(),
    updatedAt: z.iso.datetime(),
  })
  .meta({ id: "SectionAdmin" });

export const createSectionRequestContract = z
  .object({ nameAr: name, nameEn: name, descriptionAr: description.optional(), descriptionEn: description.optional(), slug })
  .meta({ id: "CreateSectionRequest" });

export const updateSectionRequestContract = z
  .object({ nameAr: name.optional(), nameEn: name.optional(), descriptionAr: description.optional(), descriptionEn: description.optional(), slug: slug.optional() })
  .meta({ id: "UpdateSectionRequest" });

export const reorderSectionsRequestContract = z.object({ sectionIds: z.array(z.uuid()).min(1).max(200) }).meta({ id: "ReorderSectionsRequest" });

export const slugCheckQueryContract = z.object({
  kind: z.enum(["sections", "tags"]),
  slug: z.string().max(SLUG_MAX_LENGTH * 2),
  excludeId: z.uuid().optional(),
});

export const slugCheckContract = z
  .object({ available: z.boolean(), reason: z.enum(["invalid", "taken", "reserved"]).optional() })
  .meta({ id: "SectionSlugCheck" });

export const sectionResponseContract = z.object({ data: sectionAdminContract });
export const sectionsListResponseContract = z.object({ data: z.array(sectionAdminContract) });
export const slugCheckResponseContract = z.object({ data: slugCheckContract });

export type ArticleCountDto = z.infer<typeof articleCountContract>;
export type SectionAdminDto = z.infer<typeof sectionAdminContract>;
export type CreateSectionRequestDto = z.infer<typeof createSectionRequestContract>;
export type UpdateSectionRequestDto = z.infer<typeof updateSectionRequestContract>;
export type SlugCheckDto = z.infer<typeof slugCheckContract>;
export type SlugCheckQueryDto = z.infer<typeof slugCheckQueryContract>;

export const moveAndDeleteSectionRequestContract = z.object({ toSectionId: z.uuid() }).meta({ id: "MoveAndDeleteSectionRequest" });
export const moveAndDeleteSectionResponseContract = z.object({ data: z.object({ movedArticleCount: z.number().int().nonnegative() }) });
