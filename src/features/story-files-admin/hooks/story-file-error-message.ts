import type { TFunction } from "i18next";
import { apiErrorOf } from "@/shared/lib/api-error";

const CODES = [
  "STORY_FILE_NOT_FOUND",
  "STORY_FILE_SLUG_INVALID",
  "STORY_FILE_SLUG_TAKEN",
  "STORY_FILE_SLUG_RESERVED",
  "STORY_FILE_SLUG_CHANGE_NOT_CONFIRMED",
  "STORY_FILE_NOT_READY",
  "STORY_FILE_STATUS_CONFLICT",
  "STORY_FILE_NOT_DELETABLE",
  "TIMELINE_EVENT_NOT_FOUND",
  "TIMELINE_EVENT_IS_LINKED",
  "TIMELINE_MOVE_NOT_ALLOWED",
  "KEY_QUESTION_NOT_FOUND",
  "KEY_QUESTION_LIMIT",
  "SUPPORTING_ARTICLE_NOT_USABLE",
  "ORDER_MISMATCH",
  "VALIDATION_FAILED",
] as const;
type KnownCode = (typeof CODES)[number];
const KNOWN = new Set<string>(CODES);

/** The dashboard-language message for a story-files API error code (spec 05 §3.6). */
export function storyFileErrorMessage(t: TFunction, error: unknown): string {
  const { code } = apiErrorOf(error);
  return code && KNOWN.has(code) ? t(`storyFiles.errors.${code as KnownCode}`) : t("storyFiles.errors.generic");
}
