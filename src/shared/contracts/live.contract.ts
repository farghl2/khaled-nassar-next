import { z } from "zod";
import { SLUG_MAX_LENGTH, SLUG_MIN_LENGTH, SLUG_PATTERN } from "@/shared/vocabulary/slug";

/**
 * Live coverage API (spec 06 §5 "Live" and the public live endpoints). Text lengths match the domain
 * (spec 06 §3.2); the domain checks them again after trimming.
 */
export const liveLanguageContract = z.enum(["ar", "en"]);
export const liveStatusContract = z.enum(["live", "ended"]);

export const LIVE_TEXT_LIMITS = { title: 120, pinnedSummary: 600, text: 1500 } as const;
const instant = z.iso.datetime();

export const liveImageContract = z
  .object({ id: z.uuid(), url: z.string(), width: z.number().int(), height: z.number().int(), alt: z.string().nullable(), credit: z.string().nullable(), dominantColor: z.string().nullable() })
  .meta({ id: "LiveImage" });

export const liveUpdateContract = z
  .object({
    id: z.uuid(),
    clientId: z.uuid(),
    text: z.string(),
    image: liveImageContract.nullable(),
    isKey: z.boolean(),
    postedAt: instant,
    /** Set when the update was edited: readers see "تحدّث". */
    editedAt: instant.nullable(),
  })
  .meta({ id: "LiveUpdate" });

export const liveCoverageContract = z
  .object({
    id: z.uuid(),
    slug: z.string(),
    language: liveLanguageContract,
    title: z.string(),
    pinnedSummary: z.string(),
    summaryUpdatedAt: instant,
    status: liveStatusContract,
    articleId: z.uuid().nullable(),
    startedAt: instant,
    endedAt: instant.nullable(),
    updatedAt: instant,
    href: z.string(),
  })
  .meta({ id: "LiveCoverage" });

export const liveListItemContract = liveCoverageContract.extend({ updatesCount: z.number().int() }).meta({ id: "LiveCoverageListItem" });

export const liveConsoleContract = liveCoverageContract.extend({ updates: z.array(liveUpdateContract), hasOlder: z.boolean() }).meta({ id: "LiveCoverageConsole" });

export const listLiveQueryContract = z.object({
  status: liveStatusContract.optional(),
  language: liveLanguageContract.optional(),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(50).default(20),
});

export const liveParamsContract = z.object({ id: z.uuid() });
export const liveUpdateParamsContract = z.object({ id: z.uuid(), updateId: z.uuid() });
/** Older updates start after this update. */
export const liveConsoleQueryContract = z.object({ before: z.uuid().optional() });

const slug = z.string().min(SLUG_MIN_LENGTH).max(SLUG_MAX_LENGTH).regex(SLUG_PATTERN);

export const startLiveRequestContract = z
  .object({
    language: liveLanguageContract,
    title: z.string().trim().min(5).max(LIVE_TEXT_LIMITS.title),
    slug,
    pinnedSummary: z.string().trim().min(10).max(LIVE_TEXT_LIMITS.pinnedSummary),
    articleId: z.uuid().optional(),
    /** "Point the breaking banner here": needs the `breaking` permission. */
    pointBanner: z.boolean().optional(),
    bannerDurationHours: z.union([z.literal(1), z.literal(3), z.literal(6), z.literal(12), z.literal(24)]).optional(),
  })
  .meta({ id: "StartLiveRequest" });

export const updateLiveRequestContract = z
  .object({
    title: z.string().trim().min(5).max(LIVE_TEXT_LIMITS.title).optional(),
    pinnedSummary: z.string().trim().min(10).max(LIVE_TEXT_LIMITS.pinnedSummary).optional(),
  })
  .meta({ id: "UpdateLiveRequest" });

export const postLiveUpdateRequestContract = z
  .object({
    /** Made on the phone: a retry with the same id returns the first update (200). */
    clientId: z.uuid(),
    text: z.string().trim().min(1).max(LIVE_TEXT_LIMITS.text),
    imageId: z.uuid().nullable().optional(),
    isKey: z.boolean().optional(),
  })
  .meta({ id: "PostLiveUpdateRequest" });

export const editLiveUpdateRequestContract = z
  .object({
    text: z.string().trim().min(1).max(LIVE_TEXT_LIMITS.text).optional(),
    imageId: z.uuid().nullable().optional(),
    isKey: z.boolean().optional(),
  })
  .meta({ id: "EditLiveUpdateRequest" });

export const endLiveRequestContract = z
  .object({
    /** Also hide an active breaking banner that points here (needs `breaking`). Default true. */
    hideBanner: z.boolean().optional(),
  })
  .meta({ id: "EndLiveRequest" });

export const publicLiveQueryContract = z.object({ language: liveLanguageContract });
export const publicLiveUpdatesQueryContract = z.object({
  language: liveLanguageContract,
  before: z.uuid(),
  limit: z.coerce.number().int().min(1).max(50).default(50),
});
export const publicLiveParamsContract = z.object({ slug });

export const publicLiveContract = z
  .object({
    id: z.uuid(),
    slug: z.string(),
    language: liveLanguageContract,
    status: liveStatusContract,
    title: z.string(),
    pinnedSummary: z.string(),
    summaryUpdatedAt: instant,
    startedAt: instant,
    endedAt: instant.nullable(),
    /** The ETag: moves with every change. */
    version: z.string(),
    updates: z.array(liveUpdateContract),
    hasOlder: z.boolean(),
    article: z.object({ slug: z.string(), title: z.string() }).nullable(),
  })
  .meta({ id: "PublicLiveCoverage" });

export const publicLiveUpdatesContract = z.object({ updates: z.array(liveUpdateContract), hasOlder: z.boolean() }).meta({ id: "PublicLiveUpdates" });

export type LiveCoverageDto = z.infer<typeof liveCoverageContract>;
export type LiveListItemDto = z.infer<typeof liveListItemContract>;
export type LiveConsoleDto = z.infer<typeof liveConsoleContract>;
export type LiveUpdateDto = z.infer<typeof liveUpdateContract>;
export type PublicLiveDto = z.infer<typeof publicLiveContract>;
export type PublicLiveUpdatesDto = z.infer<typeof publicLiveUpdatesContract>;
export type StartLiveRequest = z.infer<typeof startLiveRequestContract>;
export type UpdateLiveRequest = z.infer<typeof updateLiveRequestContract>;
export type PostLiveUpdateRequest = z.infer<typeof postLiveUpdateRequestContract>;
export type EditLiveUpdateRequest = z.infer<typeof editLiveUpdateRequestContract>;

export const liveCoverageResponseContract = z.object({ data: liveCoverageContract });
export const liveListResponseContract = z.object({ data: z.array(liveListItemContract), meta: z.object({ page: z.number(), pageSize: z.number(), total: z.number() }) });
export const liveConsoleResponseContract = z.object({ data: liveConsoleContract, meta: z.object({ hasOlder: z.boolean() }) });
export const liveUpdateResponseContract = z.object({ data: liveUpdateContract });
export const publicLiveResponseContract = z.object({ data: publicLiveContract });
export const publicLiveUpdatesResponseContract = z.object({ data: publicLiveUpdatesContract });
