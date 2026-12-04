import type { TFunction } from "i18next";
import { apiErrorOf } from "@/shared/lib/api-error";

/** The Kuwaiti-dialect (or English) message for a sections API error code. */
export function sectionErrorMessage(t: TFunction, error: unknown): string {
  switch (apiErrorOf(error).code) {
    case "SECTION_NAME_TAKEN":
      return t("taxonomy.errors.sectionNameTaken");
    case "SLUG_TAKEN":
      return t("taxonomy.errors.slugTaken");
    case "SLUG_RESERVED":
      return t("taxonomy.errors.slugReserved");
    case "INVALID_SLUG":
      return t("taxonomy.errors.invalidSlug");
    case "SECTION_HAS_ARTICLES":
      return t("taxonomy.errors.sectionHasArticles");
    case "SECTION_ORDER_STALE":
      return t("taxonomy.errors.sectionOrderStale");
    case "INVALID_MOVE_TARGET":
      return t("taxonomy.errors.invalidMoveTarget");
    case "SECTION_NOT_FOUND":
      return t("taxonomy.errors.sectionNotFound");
    default:
      return t("taxonomy.errors.generic");
  }
}
