import { CACHE_TAGS } from "@/server/platform/cache-revalidation/cache-tags";
import { seoCounterWarnings, titleTemplateProblem } from "@/shared/vocabulary/seo";
import type { Bilingual, SettingsGroup } from "../settings-group";
import { ConfirmationMismatchError, TitleTemplateInvalidError } from "../site-settings-errors";

/** Site-wide search settings (A-SITE-06, spec 08 §3.1). */
export type SeoValue = {
  /** Per language, so English pages end with the English site name. Contains `{title}` once. */
  titleTemplate: Bilingual;
  homeTitle: Bilingual;
  homeDescription: Bilingual;
  /** For pages without their own description. */
  defaultDescription: Bilingual;
  defaultShareImageMediaId: string | null;
  publisherName: Bilingual;
  /** null: the identity logo is used. */
  publisherLogoMediaId: string | null;
  /** Extra `sameAs` links (Wikipedia, Wikidata…), on top of the social accounts. */
  extraSameAs: string[];
  /** Only the `content` value of each verification tag; "" when not set. */
  verification: { google: string; bing: string };
  hideFromSearch: boolean;
};

const HOME_DESCRIPTION: Bilingual = {
  ar: "أخبار وتحليلات من الكويت بصوت خالد نصار: الموجز اليومي، الملفات، والتحقيقات.",
  en: "News and analysis from Kuwait by Khaled Nassar: the daily brief, story files and investigations.",
};

/** The prototype's values (spec 08 §6). */
export const SEO_DEFAULTS: SeoValue = {
  titleTemplate: { ar: "{title} · آخر الأخبار مع خالد نصار", en: "{title} · Latest News with Khaled Nassar" },
  homeTitle: { ar: "آخر الأخبار مع خالد نصار", en: "Latest News with Khaled Nassar" },
  homeDescription: HOME_DESCRIPTION,
  defaultDescription: HOME_DESCRIPTION,
  defaultShareImageMediaId: null,
  publisherName: { ar: "آخر الأخبار مع خالد نصار", en: "Latest News with Khaled Nassar" },
  publisherLogoMediaId: null,
  extraSameAs: [],
  verification: { google: "", bing: "" },
  hideFromSearch: false,
};

export const seoGroup: SettingsGroup<SeoValue> = {
  key: "seo",
  permission: "siteSeo",
  tags: [CACHE_TAGS.settings("seo")],
  defaults: SEO_DEFAULTS,
  mediaOwnerId: "00000000-0000-4000-8000-5e7700000005",
  mediaFields: [
    { field: "defaultShareImageMediaId", role: "share_image" },
    { field: "publisherLogoMediaId", role: "publisher_logo" },
  ],
  needsSiteNames: true,
  check(value, context) {
    for (const language of ["ar", "en"] as const) {
      const problem = titleTemplateProblem(value.titleTemplate[language]);
      if (problem) throw new TitleTemplateInvalidError(language, problem);
    }
    // Turning hiding on removes the site from Google: the site name must be typed (F-J32). Turning it off needs nothing.
    if (value.hideFromSearch && !context.before.hideFromSearch) {
      const typed = (context.confirmation ?? "").trim();
      const names = context.siteNames ? [context.siteNames.ar.trim(), context.siteNames.en.trim()] : [];
      if (typed === "" || !names.includes(typed)) throw new ConfirmationMismatchError();
    }
  },
  warnings: (value) => seoCounterWarnings(value),
  summary: (value) => ({
    hiddenFromSearch: value.hideFromSearch,
    verifiedGoogle: value.verification.google !== "",
    verifiedBing: value.verification.bing !== "",
  }),
  fieldLabels: {
    titleTemplate: { ar: "قالب العنوان", en: "Title template" },
    homeTitle: { ar: "عنوان الصفحة الرئيسية", en: "Home title" },
    homeDescription: { ar: "وصف الصفحة الرئيسية", en: "Home description" },
    defaultDescription: { ar: "الوصف الافتراضي", en: "Default description" },
    defaultShareImageMediaId: { ar: "صورة المشاركة الافتراضية", en: "Default share image" },
    publisherName: { ar: "اسم الناشر", en: "Publisher name" },
    publisherLogoMediaId: { ar: "شعار الناشر", en: "Publisher logo" },
    extraSameAs: { ar: "روابط الملفات (sameAs)", en: "Profile links (sameAs)" },
    verification: { ar: "رموز التحقق", en: "Verification codes" },
    hideFromSearch: { ar: "إخفاء الموقع عن البحث", en: "Hide from search" },
  },
};
