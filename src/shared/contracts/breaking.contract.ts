import { z } from "zod";

/**
 * Breaking banner API (spec 06 §5 "Breaking" and the public banner). The duration and target rules are
 * checked by the domain (BREAKING_DURATION_INVALID, BREAKING_TARGET_INVALID), so the dashboard gets one
 * error code for each.
 */
export const breakingLanguageContract = z.enum(["ar", "en"]);

/** The duration chips: hours from now. */
export const BREAKING_DURATION_HOURS = [1, 3, 6, 12, 24] as const;
const durationHours = z.union([z.literal(1), z.literal(3), z.literal(6), z.literal(12), z.literal(24)]);
const instant = z.iso.datetime({ offset: true });

export const breakingAlertContract = z
  .object({
    id: z.uuid(),
    language: breakingLanguageContract,
    articleId: z.uuid().nullable(),
    liveCoverageId: z.uuid().nullable(),
    /** The article's published title, else the coverage title; null when neither can be shown any more. */
    headline: z.string().nullable(),
    /** The live page while the coverage is live, else the article; null when neither is public. */
    href: z.string().nullable(),
    startsAt: z.iso.datetime(),
    endsAt: z.iso.datetime(),
    isActive: z.boolean(),
    /** null when the system started it (a scheduled breaking article). */
    createdBy: z.object({ id: z.uuid(), name: z.string() }).nullable(),
  })
  .meta({ id: "BreakingAlert" });

export const currentBreakingQueryContract = z.object({ language: breakingLanguageContract });

export const listBreakingQueryContract = z.object({
  language: breakingLanguageContract.optional(),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(50).default(20),
});

export const showBreakingRequestContract = z
  .object({
    language: breakingLanguageContract,
    articleId: z.uuid().optional(),
    liveCoverageId: z.uuid().optional(),
    durationHours: durationHours.optional(),
    /** An exact end instead of a chip; wins when both are sent. */
    endsAt: instant.optional(),
    /** The journalist confirmed "Replace?"; without it an active banner answers 409 BREAKING_ACTIVE. */
    replaceCurrent: z.boolean().optional(),
  })
  .meta({ id: "ShowBreakingRequest" });

export const changeBreakingRequestContract = z
  .object({
    durationHours: durationHours.optional(),
    endsAt: instant.optional(),
    /** null: point back to the article alone. */
    liveCoverageId: z.uuid().nullable().optional(),
  })
  .meta({ id: "ChangeBreakingRequest" });

export const breakingParamsContract = z.object({ id: z.uuid() });

export const breakingArticleOptionsQueryContract = z.object({
  language: breakingLanguageContract,
  q: z.string().max(200).default(""),
});

export const breakingArticleOptionContract = z
  .object({ articleId: z.uuid(), slug: z.string(), title: z.string(), publishedAt: z.iso.datetime() })
  .meta({ id: "BreakingArticleOption" });

/** The banner readers see, from the public endpoint. */
export const publicBreakingContract = z
  .object({ id: z.uuid(), headline: z.string(), href: z.string(), publishedAt: z.iso.datetime(), endsAt: z.iso.datetime() })
  .meta({ id: "PublicBreaking" });

export const publicBreakingQueryContract = z.object({ language: breakingLanguageContract });

export const breakingAlertResponseContract = z.object({ data: breakingAlertContract });
export const currentBreakingResponseContract = z.object({ data: breakingAlertContract.nullable() });
export const breakingListResponseContract = z.object({
  data: z.array(breakingAlertContract),
  meta: z.object({ page: z.number(), pageSize: z.number(), total: z.number() }),
});
export const breakingArticleOptionsResponseContract = z.object({ data: z.array(breakingArticleOptionContract) });
export const publicBreakingResponseContract = z.object({ data: publicBreakingContract.nullable() });

export type BreakingLanguage = z.infer<typeof breakingLanguageContract>;
export type BreakingDurationHours = (typeof BREAKING_DURATION_HOURS)[number];
export type BreakingAlertDto = z.infer<typeof breakingAlertContract>;
export type ShowBreakingRequestDto = z.infer<typeof showBreakingRequestContract>;
export type ChangeBreakingRequestDto = z.infer<typeof changeBreakingRequestContract>;
export type BreakingArticleOptionDto = z.infer<typeof breakingArticleOptionContract>;
export type PublicBreakingDto = z.infer<typeof publicBreakingContract>;
