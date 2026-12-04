import { z } from "zod";

/**
 * The article body as stored and sent (spec 03 §2.1): our own block list with inline runs, never HTML.
 * The server checks the business rules (video hosts, link protocols, sizes) after this shape check.
 */
export const inlineRunSchema = z
  .object({
    text: z.string().max(20_000),
    marks: z.array(z.enum(["bold", "italic"])).max(2).optional(),
    link: z.string().max(2_000).optional(),
  })
  .meta({ id: "InlineRun" });

export const richTextSchema = z.array(inlineRunSchema).max(500);

const caption = z.string().max(500).optional();

export const bodyBlockSchema = z
  .discriminatedUnion("type", [
    z.object({ type: z.literal("paragraph"), content: richTextSchema }),
    z.object({ type: z.literal("heading"), level: z.union([z.literal(2), z.literal(3)]), content: richTextSchema }),
    z.object({ type: z.literal("list"), ordered: z.boolean(), items: z.array(richTextSchema).max(200) }),
    z.object({ type: z.literal("quote"), content: richTextSchema, cite: z.string().max(200).optional() }),
    z.object({ type: z.literal("why_it_matters"), content: richTextSchema }),
    z.object({ type: z.literal("my_take"), content: richTextSchema }),
    z.object({ type: z.literal("image"), mediaId: z.uuid(), caption }),
    z.object({ type: z.literal("gallery"), mediaIds: z.array(z.uuid()).max(20), caption }),
    z.object({ type: z.literal("video"), url: z.string().max(2_000), caption }),
    z.object({ type: z.literal("pull_quote"), text: z.string().max(600), by: z.string().max(200).optional() }),
    z.object({
      type: z.literal("table"),
      caption,
      head: z.array(z.string().max(200)).max(20),
      rows: z.array(z.array(z.string().max(1_000)).max(20)).max(200),
    }),
  ])
  .meta({ id: "BodyBlock" });

export const bodySchema = z.array(bodyBlockSchema).max(400);

export type InlineRunDto = z.infer<typeof inlineRunSchema>;
export type BodyBlockDto = z.infer<typeof bodyBlockSchema>;
