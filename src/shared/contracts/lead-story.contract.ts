import { z } from "zod";

/**
 * Lead story pin API (spec 06 §5 "Lead story pin", §2.12). The 1 hour to 7 days rule is checked by the
 * domain (LEAD_STORY_DURATION_INVALID), so the dashboard gets one error code for it.
 */
export const leadStoryLanguageContract = z.enum(["ar", "en"]);

export const leadStoryArticleContract = z
  .object({ articleId: z.uuid(), slug: z.string(), title: z.string(), publishedAt: z.iso.datetime() })
  .meta({ id: "LeadStoryArticle" });

export const leadStoryPinContract = z
  .object({
    language: leadStoryLanguageContract,
    articleId: z.uuid(),
    /** null: until someone removes it. */
    pinnedUntil: z.iso.datetime().nullable(),
    /** The pin hasn't ended and its article is still published in that language. */
    inEffect: z.boolean(),
    /** null when the article is no longer published in that language. */
    article: leadStoryArticleContract.nullable(),
  })
  .meta({ id: "LeadStoryPin" });

export const leadStoryLanguageParamsContract = z.object({ language: leadStoryLanguageContract });

export const pinLeadStoryRequestContract = z
  .object({ articleId: z.uuid(), pinnedUntil: z.iso.datetime({ offset: true }).nullable() })
  .meta({ id: "PinLeadStoryRequest" });

export const leadStoryArticleOptionsQueryContract = z.object({
  language: leadStoryLanguageContract,
  q: z.string().max(200).default(""),
  /** The editor's "Pin as lead story": answer only this article. */
  articleId: z.uuid().optional(),
});

export const leadStoryPinsResponseContract = z.object({ data: z.array(leadStoryPinContract) });
export const leadStoryPinResponseContract = z.object({ data: leadStoryPinContract });
export const leadStoryArticleOptionsResponseContract = z.object({ data: z.array(leadStoryArticleContract) });

export type LeadStoryLanguage = z.infer<typeof leadStoryLanguageContract>;
export type LeadStoryArticleDto = z.infer<typeof leadStoryArticleContract>;
export type LeadStoryPinDto = z.infer<typeof leadStoryPinContract>;
export type PinLeadStoryRequestDto = z.infer<typeof pinLeadStoryRequestContract>;
