import type { TFunction } from "i18next";
import { apiErrorOf } from "@/shared/lib/api-error";

const CODES = [
  "BRIEF_NOT_FOUND",
  "BRIEF_EXISTS",
  "BRIEF_ITEM_COUNT",
  "BRIEF_SCHEDULE_INVALID",
  "BRIEF_CHANGED",
  "BRIEF_PUBLISHED",
  "BRIEF_WRONG_STATE",
  "BRIEF_ARTICLE_NOT_PUBLISHED",
  "ARTICLE_CHECKLIST_INCOMPLETE",
  "ARTICLE_CHECKLIST_RISKY_NOT_CONFIRMED",
  "VALIDATION_FAILED",
] as const;
type KnownCode = (typeof CODES)[number];
const KNOWN = new Set<string>(CODES);

/** The dashboard-language message for a brief API error code (spec 06 §3.1, §5). */
export function briefErrorMessage(t: TFunction, error: unknown): string {
  const { code } = apiErrorOf(error);
  return code && KNOWN.has(code) ? t(`briefEditor.errors.${code as KnownCode}`) : t("briefEditor.errors.generic");
}
