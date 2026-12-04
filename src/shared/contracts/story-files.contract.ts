import { z } from "zod";
import { SLUG_MAX_LENGTH } from "@/shared/vocabulary/slug";

/**
 * Story files API (spec 05 §5). Lengths and rules are checked again by the domain; these keep bad
 * input out early. `null` or "" clears an optional text.
 */
const text = (max: number) => z.string().max(max * 2).nullable();
const language = z.enum(["ar", "en"]);
const status = z.enum(["draft", "active", "closed"]);
const day = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);

export const storyFileImageContract = z
  .object({
    id: z.uuid(),
    url: z.string(),
    width: z.number().int(),
    height: z.number().int(),
    altAr: z.string().nullable(),
    altEn: z.string().nullable(),
    credit: z.string().nullable(),
    dominantColor: z.string().nullable(),
  })
  .meta({ id: "StoryFileImage" });

export const storyFileOptionContract = z
  .object({ id: z.uuid(), nameAr: z.string().nullable(), nameEn: z.string().nullable(), status })
  .meta({ id: "StoryFileOption" });

export const storyFileListItemContract = z
  .object({
    id: z.uuid(),
    slug: z.string().nullable(),
    nameAr: z.string().nullable(),
    nameEn: z.string().nullable(),
    status,
    image: storyFileImageContract.nullable(),
    linkedArticles: z.number().int().nonnegative(),
    updates: z.object({ ar: z.number().int().nonnegative(), en: z.number().int().nonnegative() }),
    lastUpdatedAt: z.iso.datetime().nullable(),
    listedIn: z.array(language),
    refreshFailed: z.boolean(),
  })
  .meta({ id: "StoryFileListItem" });

export const timelineEntryAdminContract = z
  .object({
    id: z.uuid(),
    kind: z.enum(["manual", "linked"]),
    date: day.nullable(),
    textAr: z.string().nullable(),
    textEn: z.string().nullable(),
    headline: z.object({ ar: z.string().nullable(), en: z.string().nullable() }).nullable(),
    articleStatus: z.array(z.object({ language, status: z.string() })),
    sourceAr: z.string().nullable(),
    sourceEn: z.string().nullable(),
    sourceUrl: z.string().nullable(),
    isKey: z.boolean(),
    isHidden: z.boolean(),
    visibleIn: z.array(language),
    canMoveUp: z.boolean(),
    canMoveDown: z.boolean(),
    articleId: z.uuid().nullable(),
  })
  .meta({ id: "TimelineEntryAdmin" });

export const keyQuestionAdminContract = z
  .object({
    id: z.uuid(),
    questionAr: z.string().nullable(),
    answerAr: z.string().nullable(),
    questionEn: z.string().nullable(),
    answerEn: z.string().nullable(),
    supportingArticle: z.object({ id: z.uuid(), title: z.string().nullable(), publishedIn: z.array(language) }),
    position: z.number().int().positive(),
    answerUpdatedAt: z.iso.datetime(),
    warnings: z.array(z.enum(["NO_LINK_IN_AR", "NO_LINK_IN_EN"])),
  })
  .meta({ id: "KeyQuestionAdmin" });

export const storyFileEditorViewContract = z
  .object({
    id: z.uuid(),
    slug: z.string().nullable(),
    nameAr: z.string().nullable(),
    nameEn: z.string().nullable(),
    descriptionAr: z.string().nullable(),
    descriptionEn: z.string().nullable(),
    whereAr: z.string().nullable(),
    whereEn: z.string().nullable(),
    whereUpdatedAt: z.iso.datetime().nullable(),
    status,
    activatedAt: z.iso.datetime().nullable(),
    closedAt: z.iso.datetime().nullable(),
    refreshFailed: z.boolean(),
    image: storyFileImageContract.nullable(),
    imageId: z.uuid().nullable(),
    readiness: z.object({ slug: z.boolean(), image: z.boolean(), ar: z.boolean(), en: z.boolean(), listedIn: z.array(language) }),
    timeline: z.array(timelineEntryAdminContract),
    questions: z.array(keyQuestionAdminContract),
    articles: z.array(z.object({ id: z.uuid(), title: z.string().nullable(), perLanguage: z.array(z.object({ language, status: z.string() })) })),
    warnings: z.array(z.string()),
    can: z.object({ delete: z.boolean() }),
  })
  .meta({ id: "StoryFileEditorView" });

const fileText = {
  nameAr: text(80).optional(),
  nameEn: text(80).optional(),
  descriptionAr: text(300).optional(),
  descriptionEn: text(300).optional(),
  whereAr: text(600).optional(),
  whereEn: text(600).optional(),
};

export const createStoryFileRequestContract = z
  .object({ ...fileText, slug: z.string().max(SLUG_MAX_LENGTH * 2).nullable().optional(), imageId: z.uuid().nullable().optional() })
  .meta({ id: "CreateStoryFileRequest" });

export const updateStoryFileRequestContract = z.object({ ...fileText, imageId: z.uuid().nullable().optional() }).meta({ id: "UpdateStoryFileRequest" });

export const changeStoryFileSlugRequestContract = z
  .object({ slug: z.string().max(SLUG_MAX_LENGTH * 2), confirmRedirect: z.boolean().optional() })
  .meta({ id: "ChangeStoryFileSlugRequest" });

export const listStoryFilesQueryContract = z.object({
  status: status.optional(),
  q: z.string().max(200).optional(),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(50).default(20),
});

export const storyFileOptionsQueryContract = z.object({
  q: z.string().max(200).optional(),
  /** Comma-separated ids, for files an article is already linked to. */
  ids: z
    .string()
    .optional()
    .transform((value) => (value ? value.split(",").filter(Boolean) : undefined))
    .pipe(z.array(z.uuid()).max(10).optional()),
});

export const storyFileSlugCheckQueryContract = z.object({ slug: z.string().max(SLUG_MAX_LENGTH * 2), fileId: z.uuid().optional() });

export const storyFileSlugCheckContract = z
  .object({ slug: z.string(), available: z.boolean(), reason: z.enum(["taken", "reserved"]).optional(), suggestion: z.string().optional() })
  .meta({ id: "StoryFileSlugCheck" });

export const addTimelineEventRequestContract = z
  .object({
    eventDate: day,
    textAr: text(200).optional(),
    textEn: text(200).optional(),
    sourceAr: text(120).optional(),
    sourceEn: text(120).optional(),
    sourceUrl: z.string().max(500).nullable().optional(),
    isKey: z.boolean().optional(),
  })
  .meta({ id: "AddTimelineEventRequest" });

export const updateTimelineEventRequestContract = addTimelineEventRequestContract
  .partial()
  .extend({ isHidden: z.boolean().optional() })
  .meta({ id: "UpdateTimelineEventRequest" });

export const moveTimelineEventRequestContract = z.object({ direction: z.enum(["up", "down"]) }).meta({ id: "MoveTimelineEventRequest" });

const questionText = { questionAr: text(160).optional(), answerAr: text(400).optional(), questionEn: text(160).optional(), answerEn: text(400).optional() };

export const addKeyQuestionRequestContract = z.object({ ...questionText, supportingArticleId: z.uuid() }).meta({ id: "AddKeyQuestionRequest" });
export const updateKeyQuestionRequestContract = z.object({ ...questionText, supportingArticleId: z.uuid().optional() }).meta({ id: "UpdateKeyQuestionRequest" });
export const reorderKeyQuestionsRequestContract = z.object({ questionIds: z.array(z.uuid()).min(1).max(8) }).meta({ id: "ReorderKeyQuestionsRequest" });

export const storyFileListResponseContract = z.object({
  data: z.array(storyFileListItemContract),
  meta: z.object({ page: z.number(), pageSize: z.number(), total: z.number(), activeCount: z.number() }),
});
export const storyFileEditorResponseContract = z.object({ data: storyFileEditorViewContract, meta: z.object({ warnings: z.array(z.string()) }).optional() });
export const storyFileOptionsResponseContract = z.object({ data: z.array(storyFileOptionContract) });
export const storyFileSlugCheckResponseContract = z.object({ data: storyFileSlugCheckContract });
export const timelineEntryResponseContract = z.object({ data: timelineEntryAdminContract });
export const timelineResponseContract = z.object({ data: z.array(timelineEntryAdminContract) });
export const keyQuestionResponseContract = z.object({ data: keyQuestionAdminContract });
export const keyQuestionsResponseContract = z.object({ data: z.array(keyQuestionAdminContract) });

export type StoryFileImageDto = z.infer<typeof storyFileImageContract>;
export type StoryFileOptionDto = z.infer<typeof storyFileOptionContract>;
export type StoryFileListItemDto = z.infer<typeof storyFileListItemContract>;
export type StoryFileEditorViewDto = z.infer<typeof storyFileEditorViewContract>;
export type TimelineEntryAdminDto = z.infer<typeof timelineEntryAdminContract>;
export type KeyQuestionAdminDto = z.infer<typeof keyQuestionAdminContract>;
export type CreateStoryFileRequestDto = z.infer<typeof createStoryFileRequestContract>;
export type UpdateStoryFileRequestDto = z.infer<typeof updateStoryFileRequestContract>;
export type ChangeStoryFileSlugRequestDto = z.infer<typeof changeStoryFileSlugRequestContract>;
export type StoryFileSlugCheckDto = z.infer<typeof storyFileSlugCheckContract>;
export type AddTimelineEventRequestDto = z.infer<typeof addTimelineEventRequestContract>;
export type UpdateTimelineEventRequestDto = z.infer<typeof updateTimelineEventRequestContract>;
export type AddKeyQuestionRequestDto = z.infer<typeof addKeyQuestionRequestContract>;
export type UpdateKeyQuestionRequestDto = z.infer<typeof updateKeyQuestionRequestContract>;
