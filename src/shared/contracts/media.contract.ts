import { z } from "zod";

/** Media API contracts (spec 02 §5). Shared by routes, OpenAPI, and the dashboard. */
export const mediaKindSchema = z.enum(["image", "audio", "document"]).meta({ id: "MediaKind" });
export const mediaBucketSchema = z.enum(["public", "private"]).meta({ id: "MediaBucket" });
export const mediaStatusSchema = z.enum(["processing", "ready", "failed"]).meta({ id: "MediaStatus" });

export const mediaUrlsSchema = z
  .object({
    original: z.string().optional(),
    audio: z.string().optional(),
    peaks: z.string().optional(),
    preview: z.string().optional(),
  })
  .meta({ id: "MediaUrls" });

export const mediaUsageItemSchema = z
  .object({
    ownerType: z.string(),
    ownerId: z.string(),
    role: z.string(),
    title: z.string().optional(),
    href: z.string().optional(),
  })
  .meta({ id: "MediaUsageItem" });

export const mediaResponseSchema = z
  .object({
    id: z.uuid(),
    kind: mediaKindSchema,
    bucket: mediaBucketSchema,
    status: mediaStatusSchema,
    fileName: z.string(),
    mimeType: z.string(),
    bytes: z.number().int().nonnegative(),
    width: z.number().int().nullable(),
    height: z.number().int().nullable(),
    dominantColor: z.string().nullable(),
    durationSeconds: z.number().nullable(),
    pages: z.number().int().nullable(),
    altAr: z.string().nullable(),
    altEn: z.string().nullable(),
    captionAr: z.string().nullable(),
    captionEn: z.string().nullable(),
    credit: z.string().nullable(),
    sourceUrl: z.string().nullable(),
    license: z.string().nullable(),
    processingError: z.string().nullable(),
    urls: mediaUrlsSchema,
    usageCount: z.number().int().nonnegative(),
    createdAt: z.iso.datetime(),
    updatedAt: z.iso.datetime(),
  })
  .meta({ id: "Media" });

export const startUploadRequestSchema = z
  .object({
    kind: mediaKindSchema,
    private: z.boolean().default(false),
    fileName: z.string().trim().min(1).max(200),
    contentType: z.string().trim().min(1).max(200),
    bytes: z.number().int().positive(),
  })
  .meta({ id: "StartUploadRequest" });

export const startUploadDataSchema = z
  .object({
    uploadId: z.uuid(),
    uploadUrl: z.string(),
    headers: z.record(z.string(), z.string()),
    expiresAt: z.iso.datetime(),
  })
  .meta({ id: "StartUploadData" });

export const startUploadResponseSchema = z.object({
  data: startUploadDataSchema,
});

export const completeUploadRequestSchema = z
  .object({
    altAr: z.string().trim().max(250).nullable().optional(),
    altEn: z.string().trim().max(250).nullable().optional(),
    captionAr: z.string().trim().max(500).nullable().optional(),
    captionEn: z.string().trim().max(500).nullable().optional(),
    credit: z.string().trim().max(200).nullable().optional(),
    sourceUrl: z.string().trim().max(500).nullable().optional(),
    license: z.string().trim().max(200).nullable().optional(),
  })
  .meta({ id: "CompleteUploadRequest" });

export const mediaEnvelopeResponseSchema = z.object({
  data: mediaResponseSchema,
});

export const listMediaQuerySchema = z.object({
  kind: mediaKindSchema.optional(),
  status: mediaStatusSchema.optional(),
  q: z.string().trim().max(120).optional(),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(50).default(24),
});

export const mediaPaginationMetaSchema = z
  .object({
    page: z.number().int().min(1),
    pageSize: z.number().int().min(1),
    total: z.number().int().min(0),
  })
  .meta({ id: "MediaPaginationMeta" });

export const listMediaResponseSchema = z.object({
  data: z.array(mediaResponseSchema),
  meta: mediaPaginationMetaSchema,
});

export const getMediaResponseSchema = z.object({
  data: mediaResponseSchema.extend({
    usages: z.array(mediaUsageItemSchema),
  }),
});

export const updateMediaDetailsRequestSchema = completeUploadRequestSchema.meta({
  id: "UpdateMediaDetailsRequest",
});

export const privateLinkResponseSchema = z.object({
  data: z.object({
    url: z.string(),
    expiresAt: z.iso.datetime(),
  }),
});

export type MediaKindDto = z.infer<typeof mediaKindSchema>;
export type MediaBucketDto = z.infer<typeof mediaBucketSchema>;
export type MediaStatusDto = z.infer<typeof mediaStatusSchema>;
export type MediaUrlsDto = z.infer<typeof mediaUrlsSchema>;
export type MediaUsageItemDto = z.infer<typeof mediaUsageItemSchema>;
export type MediaDto = z.infer<typeof mediaResponseSchema>;
export type StartUploadRequestDto = z.infer<typeof startUploadRequestSchema>;
export type StartUploadDataDto = z.infer<typeof startUploadDataSchema>;
export type CompleteUploadRequestDto = z.infer<typeof completeUploadRequestSchema>;
export type ListMediaQueryDto = z.infer<typeof listMediaQuerySchema>;
export type UpdateMediaDetailsRequestDto = z.infer<typeof updateMediaDetailsRequestSchema>;
export type PrivateLinkResponseDto = z.infer<typeof privateLinkResponseSchema>;
