import type { TFunction } from "i18next";

type Bilingual = { ar: string; en: string };
const isBilingual = (value: unknown): value is Bilingual => typeof value === "object" && value !== null && "ar" in value && "en" in value;

/** The one-line summary under a group on the hub, e.g. "آخر الأخبار مع خالد نصار · فاتح". */
export function groupSummaryText(t: TFunction, key: string, summary: Record<string, unknown>, language: "ar" | "en"): string {
  if (key === "identity") {
    const name = isBilingual(summary.siteName) ? summary.siteName[language] : "";
    const theme = typeof summary.defaultTheme === "string" ? t(`settings.identity.themes.${summary.defaultTheme as "light"}`) : "";
    return [name, theme].filter(Boolean).join(" · ");
  }
  return "";
}
