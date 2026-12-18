import type { TFunction } from "i18next";
import { apiErrorOf } from "@/shared/lib/api-error";

const KNOWN = ["LIVE_NOT_FOUND", "LIVE_UPDATE_NOT_FOUND", "LIVE_ENDED", "LIVE_SLUG_TAKEN", "MEDIA_NOT_FOUND", "MEDIA_TYPE_NOT_ALLOWED", "PERMISSION_DENIED"] as const;
type KnownCode = (typeof KNOWN)[number];

/** The toast for a failed live coverage call, in the dashboard language. */
export function liveErrorMessage(t: TFunction, error: unknown): string {
  const { code } = apiErrorOf(error);
  if (code && (KNOWN as readonly string[]).includes(code)) return t(`liveEditor.errors.${code as KnownCode}`);
  return t("liveEditor.errors.generic");
}
