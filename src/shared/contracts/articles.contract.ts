import { z } from "zod";
import { ARTICLE_TYPES } from "@/shared/vocabulary/article-types";
import { bodySchema } from "./article-blocks.contract";

/** Articles API contracts (spec 03 §5). Shared by routes, OpenAPI and the dashboard. */
export const articleLanguageSchema = z.enum(["ar", "en"]).meta({ id: "ArticleLanguage" });
export const articleTypeSchema = z.enum(ARTICLE_TYPES).meta({ id: "ArticleType" });
export const translationStatusSchema = z
  .enum(["draft", "ready_for_review", "rejected", "scheduled", "published", "unpublished"])
  .meta({ id: "TranslationStatus" });

export const sourceSchema = z
  .object({ description: z.string().max(300), url: z.string().max(2_000).nullable() })
  .meta({ id: "ArticleSource" });

/* ---------- Requests ---------- */

export const createArticleRequestSchema = z.object({
  language: articleLanguageSchema,
  type: articleTypeSchema.optional(),
  sectionId: z.uuid().optional(),
});

export const updateArticleSettingsRequestSchema = z
  .object({
    type: articleTypeSchema.nullable(),
    sectionId: z.uuid().nullable(),
    tagIds: z.array(z.uuid()).max(15),
    storyFileIds: z.array(z.uuid()).max(3),
    featuredImageId: z.uuid().nullable(),
    isSponsored: z.boolean(),
    sponsorName: z.string().max(120).nullable(),
    adsDisabled: z.boolean(),
  })
  .partial();

export const saveWorkingCopyRequestSchema = z.object({
  baseVersion: z.number().int().nonnegative(),
  lockToken: z.string().min(8).max(100),
  title: z.string().max(120).optional(),
  subheadline: z.string().max(200).nullable().optional(),
  whatHappened: z.array(z.string().max(240)).max(4).optional(),
  body: bodySchema.optional(),
  sources: z.array(sourceSchema).max(30).optional(),
  metaTitle: z.string().max(70).nullable().optional(),
  metaDescription: z.string().max(300).nullable().optional(),
});

export const lockRequestSchema = z.object({ lockToken: z.string().min(8).max(100) });
export const saveVersionRequestSchema = z.object({ note: z.string().max(200).optional() });
export const changeSlugRequestSchema = z.object({ slug: z.string().max(200), confirmRedirect: z.boolean().optional() });
export const slugCheckQuerySchema = z.object({ slug: z.string().max(200), articleId: z.uuid().optional() });

const booleanQuery = z.enum(["true", "false"]).transform((value) => value === "true");

export const listArticlesQuerySchema = z.object({
  q: z.string().max(200).optional(),
  status: z.union([translationStatusSchema, z.literal("archived")]).optional(),
  language: articleLanguageSchema.optional(),
  sectionId: z.uuid().optional(),
  storyFileId: z.uuid().optional(),
  type: articleTypeSchema.optional(),
  missingTranslation: booleanQuery.optional(),
  waitingForReview: booleanQuery.optional(),
  from: z.iso.date().optional(),
  to: z.iso.date().optional(),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(50).default(20),
});

/* ---------- Responses ---------- */

export const requirementSchema = z.object({ code: z.string(), field: z.string() }).meta({ id: "ArticleRequirement" });

export const answerReadinessSchema = z
  .object({ passed: z.number().int(), total: z.number().int(), items: z.array(z.object({ code: z.string(), ok: z.boolean() })) })
  .meta({ id: "AnswerReadiness" });

export const workingCopySchema = z.object({
  title: z.string(),
  subheadline: z.string().nullable(),
  whatHappened: z.array(z.string()),
  body: bodySchema,
  sources: z.array(sourceSchema),
  metaTitle: z.string().nullable(),
  metaDescription: z.string().nullable(),
});

export const editorTranslationSchema = z
  .object({
    id: z.uuid(),
    language: articleLanguageSchema,
    status: translationStatusSchema,
    copy: workingCopySchema,
    prefill: z.object({ metaTitle: z.string(), metaDescription: z.string() }),
    cardLine: z.string().nullable(),
    workingVersion: z.number().int(),
    hasUnpublishedChanges: z.boolean(),
    scheduledAt: z.iso.datetime().nullable(),
    firstPublishedAt: z.iso.datetime().nullable(),
    visibleUpdatedAt: z.iso.datetime().nullable(),
    rejectionReason: z.string().nullable(),
    originalChangedAt: z.iso.datetime().nullable(),
    refreshFailed: z.boolean(),
    wordCount: z.number().int(),
    readingMinutes: z.number().int(),
    lock: z.object({ userName: z.string(), until: z.iso.datetime(), mine: z.boolean() }).nullable(),
    requirements: z.array(requirementSchema),
    answerReadiness: answerReadinessSchema,
  })
  .meta({ id: "ArticleEditorTranslation" });

export const articleEditorViewSchema = z
  .object({
    id: z.uuid(),
    slug: z.string().nullable(),
    originalLanguage: articleLanguageSchema,
    type: articleTypeSchema.nullable(),
    sectionId: z.uuid().nullable(),
    tagIds: z.array(z.uuid()),
    storyFileIds: z.array(z.uuid()),
    featuredImageId: z.uuid().nullable(),
    isSponsored: z.boolean(),
    sponsorName: z.string().nullable(),
    adsDisabled: z.boolean(),
    archivedAt: z.iso.datetime().nullable(),
    isLive: z.boolean(),
    wasEverPublished: z.boolean(),
    translations: z.array(editorTranslationSchema),
    tags: z.array(z.object({ id: z.uuid(), kind: z.enum(["person", "organisation", "place", "topic"]), nameAr: z.string(), nameEn: z.string() })),
    storyFiles: z.array(z.object({ id: z.uuid(), nameAr: z.string().nullable(), nameEn: z.string().nullable(), status: z.enum(["draft", "active", "closed"]) })),
    options: z.object({ sections: z.array(z.object({ id: z.uuid(), nameAr: z.string(), nameEn: z.string() })) }),
    can: z.object({
      edit: z.boolean(),
      publish: z.boolean(),
      submit: z.boolean(),
      correct: z.boolean(),
      translate: z.boolean(),
      archive: z.boolean(),
      breaking: z.boolean(),
      /** "Pin as lead story" in the actions menu (spec 06 §2.12). */
      pinLeadStory: z.boolean(),
    }),
    warnings: z.array(z.string()),
  })
  .meta({ id: "ArticleEditorView" });

export const articleListItemSchema = z
  .object({
    id: z.uuid(),
    slug: z.string().nullable(),
    type: articleTypeSchema.nullable(),
    sectionId: z.uuid().nullable(),
    archivedAt: z.iso.datetime().nullable(),
    translations: z.array(
      z.object({
        language: articleLanguageSchema,
        status: translationStatusSchema,
        title: z.string(),
        firstPublishedAt: z.iso.datetime().nullable(),
        scheduledAt: z.iso.datetime().nullable(),
        hasUnpublishedChanges: z.boolean(),
        originalChangedAt: z.iso.datetime().nullable(),
      }),
    ),
    views7d: z.number().int().nullable(),
    updatedAt: z.iso.datetime(),
  })
  .meta({ id: "ArticleListItem" });

export const saveWorkingCopyResponseSchema = z
  .object({
    workingVersion: z.number().int(),
    savedAt: z.iso.datetime(),
    hasUnpublishedChanges: z.boolean(),
    wordCount: z.number().int(),
    readingMinutes: z.number().int(),
    requirements: z.array(requirementSchema),
    answerReadiness: answerReadinessSchema,
  })
  .meta({ id: "SaveWorkingCopyResult" });

export const slugCheckResponseSchema = z
  .object({ slug: z.string(), available: z.boolean(), suggestion: z.string().optional() })
  .meta({ id: "SlugCheck" });

export const lockResponseSchema = z.object({ lockedUntil: z.iso.datetime() }).meta({ id: "EditLock" });

export const revisionSummarySchema = z
  .object({ id: z.uuid(), version: z.number().int(), kind: z.string(), note: z.string().nullable(), createdAt: z.iso.datetime() })
  .meta({ id: "RevisionSummary" });

export const envelope = <T extends z.ZodType>(data: T) => z.object({ data, message: z.string().optional() });

export type ArticleLanguage = z.infer<typeof articleLanguageSchema>;
export type ArticleEditorView = z.infer<typeof articleEditorViewSchema>;
export type EditorTranslation = z.infer<typeof editorTranslationSchema>;
export type ArticleListItem = z.infer<typeof articleListItemSchema>;
export type SaveWorkingCopyRequest = z.infer<typeof saveWorkingCopyRequestSchema>;
export type SaveWorkingCopyResult = z.infer<typeof saveWorkingCopyResponseSchema>;
export type UpdateArticleSettingsRequest = z.infer<typeof updateArticleSettingsRequestSchema>;
export type ListArticlesQuery = z.infer<typeof listArticlesQuerySchema>;
export type SlugCheck = z.infer<typeof slugCheckResponseSchema>;
export type RevisionSummary = z.infer<typeof revisionSummarySchema>;
export type WorkingCopyDto = z.infer<typeof workingCopySchema>;
