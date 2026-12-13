import type { TFunction } from "i18next";
import { apiErrorOf } from "@/shared/lib/api-error";

const KNOWN = new Set([
  "SETTINGS_CHANGED",
  "SETTINGS_GROUP_NOT_FOUND",
  "BRAND_COLOUR_LOW_CONTRAST",
  "TEMPLATE_PLACEHOLDER_INVALID",
  "SETTINGS_REFERENCE_INVALID",
  "SETTINGS_HISTORY_NOT_FOUND",
  "SETTINGS_RESTORE_INVALID",
  "VALIDATION_FAILED",
  "FORBIDDEN",
  "TITLE_TEMPLATE_INVALID",
  "CONFIRMATION_MISMATCH",
  "REDIRECT_DUPLICATE",
  "REDIRECT_LOOP",
  "REDIRECT_SHADOWS_LIVE_PAGE",
  "REDIRECT_PATH_INVALID",
  "REDIRECT_NOT_FOUND",
  "PAGE_NOT_FOUND",
  "PAGE_REQUIRED",
  "PAGE_INCOMPLETE",
  "PAGE_SLUG_TAKEN",
  "PAGE_SLUG_INVALID",
  "SLUG_RESERVED",
  "PAGE_BLOCK_NOT_ALLOWED",
  "PAGE_REVISION_NOT_FOUND",
  "GOOGLE_KEY_INVALID",
  "GOOGLE_KEY_REJECTED",
  "GOOGLE_NOT_CONFIGURED",
  "LEAD_STORY_TARGET_INVALID",
  "LEAD_STORY_DURATION_INVALID",
]);

/** The toast for a failed settings call, in the dashboard language. */
export function settingsErrorMessage(t: TFunction, error: unknown): string {
  const { code } = apiErrorOf(error);
  if (code && KNOWN.has(code)) return t(`settings.errors.${code}` as "settings.errors.SETTINGS_CHANGED");
  return t("settings.errors.generic");
}
