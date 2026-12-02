import { z } from "zod";
import { SLUG_MAX_LENGTH } from "@/shared/vocabulary/slug";

/** The section form (spec 04 §8). Built on the contract's limits; empty descriptions are sent as null. */
export const sectionFormSchema = z.object({
  nameAr: z.string().trim().min(2).max(40),
  nameEn: z.string().trim().min(2).max(40),
  descriptionAr: z.string().trim().max(300),
  descriptionEn: z.string().trim().max(300),
  slug: z.string().trim().min(1).max(SLUG_MAX_LENGTH),
});

export type SectionFormValues = z.infer<typeof sectionFormSchema>;

export const EMPTY_SECTION_FORM: SectionFormValues = { nameAr: "", nameEn: "", descriptionAr: "", descriptionEn: "", slug: "" };
