import { z } from "zod";
import { TAG_KIND_VALUES } from "@/shared/contracts/tags.contract";
import { SLUG_MAX_LENGTH } from "@/shared/vocabulary/slug";

/** The tag form and the picker's new-tag card (spec 04 §8). An empty Wikidata id is sent as null. */
export const tagFormSchema = z.object({
  nameAr: z.string().trim().min(2).max(60),
  nameEn: z.string().trim().min(2).max(60),
  kind: z.enum(TAG_KIND_VALUES),
  slug: z.string().trim().min(1).max(SLUG_MAX_LENGTH),
  wikidataId: z.string().trim().regex(/^(Q[1-9][0-9]{0,9})?$/),
});

export type TagFormValues = z.infer<typeof tagFormSchema>;

export const EMPTY_TAG_FORM: TagFormValues = { nameAr: "", nameEn: "", kind: "topic", slug: "", wikidataId: "" };
