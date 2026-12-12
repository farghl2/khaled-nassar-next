import { z } from "zod";
import { SLUG_MAX_LENGTH, SLUG_MIN_LENGTH, SLUG_PATTERN } from "@/shared/vocabulary/slug";
import { richTextSchema } from "./article-blocks.contract";

/**
 * Static pages API (spec 08 §5, Pages). Bodies use spec 03's block format with a smaller allow-list
 * (§2.9): paragraphs, headings, lists and quotes. The server checks the allow-list and links again.
 */

export const PAGE_KINDS = ["editorial", "corrections", "privacy", "contact", "advertise", "credits", "custom"] as const;
export const PAGE_STATUSES = ["draft", "published", "unpublished"] as const;
export const PAGE_TITLE_MAX = 120;

export const pageBlockContract = z
  .discriminatedUnion("type", [
    z.object({ type: z.literal("paragraph"), content: richTextSchema }),
    z.object({ type: z.literal("heading"), level: z.union([z.literal(2), z.literal(3)]), content: richTextSchema }),
    z.object({ type: z.literal("list"), ordered: z.boolean(), items: z.array(richTextSchema).max(200) }),
    z.object({ type: z.literal("quote"), content: richTextSchema, cite: z.string().max(200).optional() }),
  ])
  .meta({ id: "PageBlock" });

const body = z.array(pageBlockContract).max(400);
const title = z.string().trim().max(PAGE_TITLE_MAX);
const slug = z.string().trim().min(SLUG_MIN_LENGTH).max(SLUG_MAX_LENGTH).regex(SLUG_PATTERN);

export const createPageRequestContract = z.object({ titleAr: title, titleEn: title, slug });

export const updatePageRequestContract = z
  .object({ titleAr: title.optional(), titleEn: title.optional(), bodyAr: body.optional(), bodyEn: body.optional(), slug: slug.optional() })
  .refine((value) => Object.keys(value).length > 0, "Send at least one field");

const pageRowShape = {
  id: z.uuid(),
  kind: z.enum(PAGE_KINDS),
  slug: z.string(),
  isRequired: z.boolean(),
  status: z.enum(PAGE_STATUSES),
  title: z.object({ ar: z.string(), en: z.string() }),
  contentUpdatedAt: z.iso.datetime().nullable(),
  hasUnpublishedChanges: z.boolean(),
  updatedAt: z.iso.datetime(),
};

export const pageRowContract = z.object(pageRowShape).meta({ id: "PageRow" });

export const pageContract = z
  .object({
    ...pageRowShape,
    titleAr: z.string(),
    titleEn: z.string(),
    bodyAr: body,
    bodyEn: body,
    published: z.object({ titleAr: z.string(), titleEn: z.string(), slug: z.string() }).nullable(),
    publishedAt: z.iso.datetime().nullable(),
    revisionsCount: z.number().int(),
  })
  .meta({ id: "Page" });

export const pageRevisionContract = z
  .object({
    id: z.uuid(),
    action: z.enum(["published", "unpublished", "restored"]),
    title: z.object({ ar: z.string(), en: z.string() }),
    slug: z.string(),
    createdBy: z.uuid(),
    createdAt: z.iso.datetime(),
  })
  .meta({ id: "PageRevision" });

export const listPageRevisionsQueryContract = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(50).default(20),
});

export type PageBlockDto = z.infer<typeof pageBlockContract>;
export type PageRowDto = z.infer<typeof pageRowContract>;
export type PageDto = z.infer<typeof pageContract>;
export type PageRevisionDto = z.infer<typeof pageRevisionContract>;
export type CreatePageRequest = z.infer<typeof createPageRequestContract>;
export type UpdatePageRequest = z.infer<typeof updatePageRequestContract>;
