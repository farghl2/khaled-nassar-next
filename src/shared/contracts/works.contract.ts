import { z } from "zod";
import { WORK_KINDS } from "@/shared/vocabulary/works";

/**
 * Works and reviews API (spec 10 §5). The contracts check shapes; the works module checks the rules (lengths,
 * the title in the book's language, permission before showing) and answers with field errors.
 * The browser imports only the types.
 */

const LANGUAGES = ["ar", "en"] as const;
const text = (max: number) => z.string().max(max * 2);
const bilingualInput = (max: number) => z.object({ ar: text(max).optional(), en: text(max).optional() });
const bilingual = z.object({ ar: z.string(), en: z.string() });
const shown = z.object({ text: z.string(), language: z.enum(LANGUAGES) });
const day = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);

export const workFieldsContract = z
  .object({
    title: bilingualInput(200),
    author: bilingualInput(120),
    publisher: bilingualInput(120).optional(),
    genre: bilingualInput(40).optional(),
    year: z.number().int(),
    bookLanguage: z.enum(LANGUAGES),
    pages: z.number().int().nullable().optional(),
    kinds: z.array(z.string().max(40)).max(8),
    note: bilingualInput(160).optional(),
    coverMediaId: z.uuid().nullable().optional(),
    coverHue: z.number().int().nullable().optional(),
    link: z.string().max(1000).nullable().optional(),
    isVisible: z.boolean().optional(),
    isFeatured: z.boolean().optional(),
  })
  .meta({ id: "WorkFields" });

/** PATCH /api/works/{id}: the whole form, or only the list's switches. */
export const updateWorkRequestContract = z
  .union([z.object({ fields: workFieldsContract }), z.object({ flags: z.object({ isVisible: z.boolean().optional(), isFeatured: z.boolean().optional() }) })])
  .meta({ id: "UpdateWorkRequest" });

const coverImage = z.object({ id: z.uuid(), url: z.string(), width: z.number().int(), height: z.number().int(), altAr: z.string().nullable(), altEn: z.string().nullable() });

export const workContract = z
  .object({
    id: z.uuid(),
    title: bilingual,
    author: bilingual,
    publisher: bilingual,
    genre: bilingual,
    year: z.number().int(),
    bookLanguage: z.enum(LANGUAGES),
    pages: z.number().int().nullable(),
    kinds: z.array(z.enum(WORK_KINDS)),
    note: bilingual,
    coverMediaId: z.uuid().nullable(),
    cover: coverImage.nullable(),
    coverHue: z.number().int(),
    link: z.string().nullable(),
    isVisible: z.boolean(),
    isFeatured: z.boolean(),
    position: z.number().int(),
    linkedReviews: z.number().int(),
    updatedAt: z.iso.datetime(),
  })
  .meta({ id: "Work" });

export const orderRequestContract = z.object({ ids: z.array(z.uuid()).min(1).max(500) }).meta({ id: "OrderRequest" });
export const deleteWorkResultContract = z.object({ unlinkedReviews: z.number().int() }).meta({ id: "DeleteWorkResult" });

export const reviewFieldsContract = z
  .object({
    workId: z.uuid().nullable().optional(),
    reviewerName: bilingualInput(100),
    reviewerRole: bilingualInput(80).optional(),
    quote: bilingualInput(280),
    reviewDate: day.nullable().optional(),
    hasPermission: z.boolean(),
  })
  .meta({ id: "ReviewFields" });

export const createReviewRequestContract = z.object({ fields: reviewFieldsContract, isVisible: z.boolean().optional() }).meta({ id: "CreateReviewRequest" });
export const updateReviewRequestContract = z.object({ fields: reviewFieldsContract }).meta({ id: "UpdateReviewRequest" });
export const reviewDisplayRequestContract = z
  .object({ isVisible: z.boolean().optional(), isPinned: z.boolean().optional() })
  .refine((body) => body.isVisible !== undefined || body.isPinned !== undefined, { message: "Nothing to change", path: ["isVisible"] })
  .meta({ id: "ReviewDisplayRequest" });

export const reviewContract = z
  .object({
    id: z.uuid(),
    workId: z.uuid().nullable(),
    workTitle: z.string().nullable(),
    reviewerName: bilingual,
    reviewerRole: bilingual,
    quote: bilingual,
    reviewDate: day,
    hasPermission: z.boolean(),
    permissionRecordedAt: z.iso.datetime().nullable(),
    isVisible: z.boolean(),
    isPinned: z.boolean(),
    position: z.number().int(),
    source: z.enum(["manual", "link"]),
    updatedAt: z.iso.datetime(),
  })
  .meta({ id: "Review" });

export const publicWorkContract = z
  .object({
    id: z.uuid(),
    title: shown,
    author: shown,
    publisher: shown.nullable(),
    genre: shown.nullable(),
    note: shown.nullable(),
    year: z.number().int(),
    bookLanguage: z.enum(LANGUAGES),
    pages: z.number().int().nullable(),
    kinds: z.array(z.enum(WORK_KINDS)),
    roles: z.array(z.enum(["editor", "contributor"])),
    cover: z.object({ url: z.string(), width: z.number().int(), height: z.number().int(), alt: z.string() }).nullable(),
    coverHue: z.number().int(),
    link: z.string().nullable(),
    isFeatured: z.boolean(),
  })
  .meta({ id: "PublicWork" });

export const publicReviewContract = z
  .object({ id: z.uuid(), name: shown, role: shown.nullable(), quote: shown, reviewDate: day, work: z.object({ id: z.uuid(), title: shown }).nullable() })
  .meta({ id: "PublicReview" });

export type WorkFieldsDto = z.infer<typeof workFieldsContract>;
export type UpdateWorkRequestDto = z.infer<typeof updateWorkRequestContract>;
export type WorkDto = z.infer<typeof workContract>;
export type CoverImageDto = z.infer<typeof coverImage>;
export type OrderRequestDto = z.infer<typeof orderRequestContract>;
export type DeleteWorkResultDto = z.infer<typeof deleteWorkResultContract>;
export type ReviewFieldsDto = z.infer<typeof reviewFieldsContract>;
export type CreateReviewRequestDto = z.infer<typeof createReviewRequestContract>;
export type ReviewDisplayRequestDto = z.infer<typeof reviewDisplayRequestContract>;
export type ReviewDto = z.infer<typeof reviewContract>;
export type ShownTextDto = z.infer<typeof shown>;
export type PublicWorkDto = z.infer<typeof publicWorkContract>;
export type PublicReviewDto = z.infer<typeof publicReviewContract>;
