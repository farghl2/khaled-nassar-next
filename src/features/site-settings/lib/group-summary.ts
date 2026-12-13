import type { TFunction } from "i18next";

type Bilingual = { ar: string; en: string };
const isBilingual = (value: unknown): value is Bilingual => typeof value === "object" && value !== null && "ar" in value && "en" in value;

const count = (value: unknown) => (typeof value === "number" ? value : 0);

/**
 * The one-line summary under a screen on the hub, from its groups' summaries: e.g. "آخر الأخبار مع خالد
 * نصار · فاتح" for Identity, "6 روابط ظاهرة · 9 أقسام ظاهرة" for Navigation. "" when nothing is loaded.
 */
export function screenSummaryText(t: TFunction, screen: string, summaries: Readonly<Record<string, Record<string, unknown>>>, language: "ar" | "en"): string {
  if (screen === "navigation") {
    const parts = [];
    if (summaries.menu) parts.push(t("settings.navigation.summary.links", { count: count(summaries.menu.linksShown) }));
    if (summaries.home) parts.push(t("settings.navigation.summary.blocks", { count: count(summaries.home.blocksShown) }));
    return parts.join(" · ");
  }
  const summary = summaries[screen];
  return summary ? groupSummaryText(t, screen, summary, language) : "";
}

/** The one-line summary of one group, e.g. "آخر الأخبار مع خالد نصار · فاتح". */
export function groupSummaryText(t: TFunction, key: string, summary: Record<string, unknown>, language: "ar" | "en"): string {
  if (key === "identity") {
    const name = isBilingual(summary.siteName) ? summary.siteName[language] : "";
    const theme = typeof summary.defaultTheme === "string" ? t(`settings.identity.themes.${summary.defaultTheme as "light"}`) : "";
    return [name, theme].filter(Boolean).join(" · ");
  }
  if (key === "about") {
    const sections = t("settings.about.summary.sections", { shown: count(summary.sectionsShown), total: count(summary.sectionsTotal) });
    const missing = Array.isArray(summary.bioMissingIn) ? (summary.bioMissingIn as string[]) : [];
    if (missing.length === 0) return sections;
    const languages = missing.map((language) => t(`settings.about.languages.${language as "ar"}`)).join("، ");
    return `${sections} · ${t("settings.about.summary.bioMissing", { languages })}`;
  }
  if (key === "social") {
    const accounts = t("settings.social.summary.accounts", { count: count(summary.accountsFilled) });
    return summary.hasWhatsappChannel ? `${accounts} · ${t("settings.social.summary.whatsapp")}` : accounts;
  }
  if (key === "seo") {
    const visibility = summary.hiddenFromSearch ? t("settings.seo.summary.hidden") : t("settings.seo.summary.visible");
    const verified = [summary.verifiedGoogle ? "Google" : null, summary.verifiedBing ? "Bing" : null].filter(Boolean);
    return verified.length > 0 ? `${visibility} · ${t("settings.seo.summary.verified", { engines: verified.join(", ") })}` : visibility;
  }
  if (key === "brief") return typeof summary.usualTime === "string" ? t("settings.brief.summary", { time: summary.usualTime }) : "";
  if (key === "integrations") return t("settings.google.summary.ids", { count: count(summary.idsFilled) });
  if (key === "ai_crawlers") {
    const answer = t("settings.aiCrawlers.summary.answer", { allowed: count(summary.answerAllowed), total: count(summary.answerTotal) });
    const training = count(summary.trainingAllowed) > 0 ? t("settings.aiCrawlers.summary.trainingAllowed", { count: count(summary.trainingAllowed) }) : t("settings.aiCrawlers.summary.trainingBlocked");
    return `${answer} · ${training}`;
  }
  return "";
}
