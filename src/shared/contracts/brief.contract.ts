import { z } from "zod";

/**
 * Daily brief API (spec 06 §5 "Brief"). Lengths and rules are checked again by the domain; these keep bad
 * input out early. The item count is left to the domain, so 6 items answer BRIEF_ITEM_COUNT.
 */
const language = z.enum(["ar", "en"]);
const status = z.enum(["draft", "scheduled", "published"]);
const day = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
const instant = z.iso.datetime({ offset: true });
const checklist = z.array(z.object({ questionId: z.uuid(), answer: z.boolean() })).max(50);

export const briefItemInputContract = z
  .object({
    articleId: z.uuid().nullable().optional(),
    whatHappened: z.string().max(400),
    whyItMatters: z.string().max(600),
    myTake: z.string().max(600).nullable().optional(),
  })
  .meta({ id: "BriefItemInput" });

export const createBriefRequestContract = z.object({ language, briefDate: day.optional() }).meta({ id: "CreateBriefRequest" });

export const saveBriefRequestContract = z
  .object({
    /** The brief's `version` as loaded. */
    version: instant,
    items: z.array(briefItemInputContract).max(10).optional(),
    audioMediaId: z.uuid().nullable().optional(),
  })
  .meta({ id: "SaveBriefRequest" });

export const scheduleBriefRequestContract = z
  .object({ scheduledAt: instant.optional(), checklist, confirmRisky: z.boolean().optional() })
  .meta({ id: "ScheduleBriefRequest" });

export const publishBriefRequestContract = z.object({ checklist, confirmRisky: z.boolean().optional() }).meta({ id: "PublishBriefRequest" });

export const listBriefsQueryContract = z.object({
  language: language.optional(),
  status: status.optional(),
  date: day.optional(),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(50).default(20),
});

export const briefArticleOptionsQueryContract = z.object({ language, q: z.string().max(200).default("") });

export const briefListItemContract = z
  .object({
    id: z.uuid(),
    language,
    briefDate: day,
    status,
    /** A scheduled brief whose time has come is already published for readers. */
    effectiveStatus: status,
    itemCount: z.number().int().nonnegative(),
    scheduledAt: z.iso.datetime().nullable(),
    publishedAt: z.iso.datetime().nullable(),
    /** Still scheduled more than 5 minutes after its time. */
    isLate: z.boolean(),
    updatedAt: z.iso.datetime(),
  })
  .meta({ id: "BriefListItem" });

export const briefContract = briefListItemContract
  .extend({
    items: z.array(
      z.object({
        position: z.number().int().min(1).max(5),
        articleId: z.uuid().nullable(),
        articleTitle: z.string().nullable(),
        articleSlug: z.string().nullable(),
        whatHappened: z.string(),
        whyItMatters: z.string(),
        myTake: z.string().nullable(),
      }),
    ),
    audio: z
      .object({ mediaId: z.uuid(), status: z.string(), bytes: z.number().int(), durationSeconds: z.number().int().nullable(), url: z.string().nullable() })
      .nullable(),
    version: z.iso.datetime(),
    distribution: z.object({ publicUrl: z.string(), whatsappText: z.string(), audioUrl: z.string().nullable() }).nullable(),
    createdAt: z.iso.datetime(),
  })
  .meta({ id: "Brief" });

export const briefArticleOptionContract = z
  .object({
    articleId: z.uuid(),
    slug: z.string(),
    title: z.string(),
    publishedAt: z.iso.datetime(),
    prefill: z.object({ whatHappened: z.string(), whyItMatters: z.string().nullable() }),
  })
  .meta({ id: "BriefArticleOption" });

export const briefListResponseContract = z.object({
  data: z.array(briefListItemContract),
  meta: z.object({ page: z.number(), pageSize: z.number(), total: z.number() }),
});
export const briefResponseContract = z.object({ data: briefContract });
export const briefArticleOptionsResponseContract = z.object({ data: z.array(briefArticleOptionContract) });

export type BriefDto = z.infer<typeof briefContract>;
export type BriefListItemDto = z.infer<typeof briefListItemContract>;
export type BriefArticleOptionDto = z.infer<typeof briefArticleOptionContract>;
export type BriefItemInputDto = z.infer<typeof briefItemInputContract>;
export type CreateBriefRequestDto = z.infer<typeof createBriefRequestContract>;
export type SaveBriefRequestDto = z.infer<typeof saveBriefRequestContract>;
export type ScheduleBriefRequestDto = z.infer<typeof scheduleBriefRequestContract>;
export type PublishBriefRequestDto = z.infer<typeof publishBriefRequestContract>;
