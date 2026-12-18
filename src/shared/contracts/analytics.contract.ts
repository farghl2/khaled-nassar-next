import { z } from "zod";

/**
 * Analytics API (spec 11 §5). Phase 1 tracking: the platform view counter's beacon (T-DATA-01).
 * The browser imports only the types.
 */

export const recordArticleViewRequestContract = z
  .object({
    articleId: z.uuid(),
    language: z.enum(["ar", "en"]),
  })
  .meta({ id: "RecordArticleViewRequest" });

export type RecordArticleViewRequest = z.infer<typeof recordArticleViewRequestContract>;
