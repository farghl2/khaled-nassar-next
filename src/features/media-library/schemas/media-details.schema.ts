import { z } from "zod";
import { updateMediaDetailsRequestSchema } from "@/shared/contracts/media.contract";
import type { MediaBucket, MediaKind } from "../types/media.types";

export const mediaDetailsBaseSchema = updateMediaDetailsRequestSchema.extend({
  altAr: z.string().trim().max(250).optional(),
  altEn: z.string().trim().max(250).optional(),
  captionAr: z.string().trim().max(500).optional(),
  captionEn: z.string().trim().max(500).optional(),
  credit: z.string().trim().max(200).optional(),
  sourceUrl: z.string().trim().max(500).optional(),
  license: z.string().trim().max(200).optional(),
});

/**
 * Form schema for editing or completing media metadata.
 * Public images require a non-empty credit (spec 02 §3, §8).
 */
export function createMediaDetailsSchema(bucket: MediaBucket, kind: MediaKind) {
  return mediaDetailsBaseSchema.superRefine((values, ctx) => {
    if (bucket === "public" && kind === "image") {
      if (!values.credit || values.credit.trim().length === 0) {
        ctx.addIssue({
          code: "custom",
          path: ["credit"],
          message: "MEDIA_CREDIT_REQUIRED",
        });
      }
    }
  });
}

export type MediaDetailsFormValues = z.infer<typeof mediaDetailsBaseSchema>;
