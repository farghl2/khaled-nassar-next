import type { TFunction } from "i18next";
import { apiErrorOf } from "@/shared/lib/api-error";

/** The dashboard-language message for a tags API error code. */
export function tagErrorMessage(t: TFunction, error: unknown): string {
  switch (apiErrorOf(error).code) {
    case "TAG_NAME_TAKEN":
      return t("taxonomy.errors.tagNameTaken");
    case "TAG_MERGE_NOT_ALLOWED":
      return t("taxonomy.errors.tagMergeNotAllowed");
    case "TAG_NOT_FOUND":
      return t("taxonomy.errors.tagNotFound");
    case "SLUG_TAKEN":
      return t("taxonomy.errors.slugTaken");
    case "SLUG_RESERVED":
      return t("taxonomy.errors.slugReserved");
    case "INVALID_SLUG":
      return t("taxonomy.errors.invalidSlug");
    case "INVALID_WIKIDATA_ID":
      return t("taxonomy.errors.invalidWikidata");
    default:
      return t("taxonomy.errors.generic");
  }
}
