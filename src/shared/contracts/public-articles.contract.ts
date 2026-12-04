import { z } from "zod";
import { ARTICLE_TYPES } from "@/shared/vocabulary/article-types";
import { bodySchema } from "./article-blocks.contract";

/**
 * What the public site gets from the articles module (spec 03 §4): the article page and the cards that
 * spec 04's section, tag and opinion pages (and later the home page) render.
 */
export const publicImageSchema = z.object({
  mediaId: z.uuid(),
  url: z.string(),
  width: z.number().int(),
  height: z.number().int(),
  alt: z.string().nullable(),
  caption: z.string().nullable(),
  credit: z.string().nullable(),
  dominantColor: z.string().nullable(),
});

export const publishedArticleCardSchema = z
  .object({
    articleId: z.uuid(),
    slug: z.string(),
    language: z.enum(["ar", "en"]),
    type: z.enum(ARTICLE_TYPES),
    title: z.string(),
    subheadline: z.string().nullable(),
    firstPoint: z.string().nullable(),
    featuredImage: publicImageSchema.pick({ mediaId: true, url: true, width: true, height: true, alt: true, dominantColor: true }).nullable(),
    sectionId: z.uuid(),
    tagIds: z.array(z.uuid()),
    publishedAt: z.iso.datetime(),
    updatedAt: z.iso.datetime().nullable(),
    readingMinutes: z.number().int(),
    isSponsored: z.boolean(),
    sponsorName: z.string().nullable(),
  })
  .meta({ id: "PublishedArticleCard" });

export const publishedArticleViewSchema = z.object({
  articleId: z.uuid(),
  translationId: z.uuid(),
  slug: z.string(),
  language: z.enum(["ar", "en"]),
  type: z.enum(ARTICLE_TYPES),
  title: z.string(),
  subheadline: z.string().nullable(),
  whatHappened: z.array(z.string()),
  body: bodySchema,
  sources: z.array(z.object({ description: z.string(), url: z.string().nullable() })),
  metaTitle: z.string(),
  metaDescription: z.string(),
  featuredImage: publicImageSchema.nullable(),
  /** Images used in the body, by media id. */
  images: z.record(z.string(), publicImageSchema),
  section: z.object({ id: z.uuid(), slug: z.string(), name: z.string() }),
  tags: z.array(z.object({ id: z.uuid(), slug: z.string(), kind: z.string(), name: z.string(), wikidataId: z.string().nullable() })),
  authors: z.array(z.object({ name: z.string() })),
  /** The story files the article is in, in order (spec 05); the page asks which are listed. */
  storyFileIds: z.array(z.uuid()),
  publishedAt: z.iso.datetime(),
  updatedAt: z.iso.datetime().nullable(),
  readingMinutes: z.number().int(),
  corrections: z.array(z.object({ description: z.string(), correctedAt: z.iso.datetime() })),
  /** The other language's version, when it is published (language switch, hreflang). */
  otherLanguage: z.object({ language: z.enum(["ar", "en"]), slug: z.string() }).nullable(),
  isSponsored: z.boolean(),
  sponsorName: z.string().nullable(),
});

export type PublishedArticleCard = z.infer<typeof publishedArticleCardSchema>;
export type PublishedArticleView = z.infer<typeof publishedArticleViewSchema>;
export type PublicImage = z.infer<typeof publicImageSchema>;

export type ArticlePathResult =
  | { kind: "live"; articleId: string }
  | { kind: "redirect"; to: string }
  | { kind: "gone" }
  | { kind: "missing" };

export const publishRequestSchema = z.object({
  checklist: z.array(z.object({ questionId: z.uuid(), answer: z.boolean() })).max(50),
  confirmRisky: z.boolean().optional(),
});

export const checklistQuestionSchema = z
  .object({
    id: z.uuid(),
    textAr: z.string(),
    textEn: z.string(),
    riskyAnswer: z.enum(["yes", "no"]).nullable(),
    inBreakingChecklist: z.boolean(),
    isActive: z.boolean(),
    position: z.number().int(),
  })
  .meta({ id: "ChecklistQuestion" });

export type ChecklistQuestionDto = z.infer<typeof checklistQuestionSchema>;
export type PublishRequest = z.infer<typeof publishRequestSchema>;

/* ---------- Slice 4: changes to live articles, versions, corrections ---------- */

export const publishChangesRequestSchema = z.object({
  kind: z.enum(["minor", "update", "correction"]),
  correctionDescription: z.string().max(1_000).optional(),
  checklist: z.array(z.object({ questionId: z.uuid(), answer: z.boolean() })).max(50).optional(),
  confirmRisky: z.boolean().optional(),
});

export const unpublishRequestSchema = z.object({ alsoOtherLanguage: z.boolean().optional() });
export const rewordCorrectionRequestSchema = z.object({ description: z.string().max(1_000) });

export const revisionSchema = z
  .object({
    id: z.uuid(),
    version: z.number().int(),
    kind: z.enum(["draft", "first_publish", "minor", "update", "correction"]),
    note: z.string().nullable(),
    createdAt: z.iso.datetime(),
    createdBy: z.uuid(),
    riskyConfirmed: z.boolean(),
    checklist: z.array(z.object({ questionId: z.uuid(), answer: z.boolean(), questionTextAr: z.string(), questionTextEn: z.string() })),
    snapshot: z.object({
      title: z.string(),
      subheadline: z.string().nullable(),
      whatHappened: z.array(z.string()),
      body: bodySchema,
      sources: z.array(z.object({ description: z.string(), url: z.string().nullable() })),
      metaTitle: z.string().nullable(),
      metaDescription: z.string().nullable(),
      slug: z.string().nullable(),
    }),
  })
  .meta({ id: "ArticleRevision" });

export const correctionSchema = z
  .object({ id: z.uuid(), description: z.string(), correctedAt: z.iso.datetime(), revisionId: z.uuid() })
  .meta({ id: "ArticleCorrection" });

export type PublishChangesRequest = z.infer<typeof publishChangesRequestSchema>;
export type RevisionDto = z.infer<typeof revisionSchema>;
export type CorrectionDto = z.infer<typeof correctionSchema>;
