import type { TFunction } from "i18next";
import { apiErrorOf } from "@/shared/lib/api-error";

const KNOWN = ["BREAKING_ACTIVE", "BREAKING_NOT_ACTIVE", "BREAKING_NOT_FOUND", "BREAKING_DURATION_INVALID", "BREAKING_TARGET_INVALID"] as const;
type KnownCode = (typeof KNOWN)[number];

/** The toast for a failed banner call, in the dashboard language. */
export function breakingErrorMessage(t: TFunction, error: unknown): string {
  const { code } = apiErrorOf(error);
  if (code && (KNOWN as readonly string[]).includes(code)) return t(`breaking.errors.${code as KnownCode}`);
  return t("breaking.errors.generic");
}
