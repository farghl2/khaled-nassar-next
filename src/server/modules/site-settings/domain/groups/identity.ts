import { CACHE_TAGS } from "@/server/platform/cache-revalidation/cache-tags";
import { brandColourVerdict, DEFAULT_BRAND_COLOUR } from "@/shared/vocabulary/brand-colour";
import type { Bilingual, SettingsGroup } from "../settings-group";
import { BrandColourLowContrastError, TemplatePlaceholderInvalidError } from "../site-settings-errors";

/** Site name, header, logo or letter mark, brand colour, theme, language and footer lines (A-SITE-03). */
export type IdentityValue = {
  siteName: Bilingual;
  headerName: Bilingual;
  /** Empty strings: no second line. */
  headerSecondLine: Bilingual;
  /** Shown instead of a logo: 1 to 3 characters. */
  letterMark: Bilingual;
  logoMediaId: string | null;
  brandColour: string;
  defaultTheme: "light" | "dark" | "system";
  defaultLanguage: "ar" | "en";
  opinionStatement: Bilingual;
  /** May contain `{year}`. */
  copyrightLine: Bilingual;
};

const COPYRIGHT_PLACEHOLDERS = ["year"] as const;

/** Placeholders used in a template, e.g. `["year"]` for "© {year}". */
export function placeholdersIn(template: string): string[] {
  return [...template.matchAll(/\{([^{}]*)\}/g)].map((match) => match[1] ?? "");
}

/** The prototype's values (spec 08 §6): used until the journalist first saves. */
export const IDENTITY_DEFAULTS: IdentityValue = {
  siteName: { ar: "آخر الأخبار مع خالد نصار", en: "Latest News with Khaled Nassar" },
  headerName: { ar: "آخر الأخبار", en: "Latest News" },
  headerSecondLine: { ar: "مع خالد نصار", en: "with Khaled Nassar" },
  letterMark: { ar: "خ", en: "K" },
  logoMediaId: null,
  brandColour: DEFAULT_BRAND_COLOUR,
  defaultTheme: "light",
  defaultLanguage: "ar",
  opinionStatement: { ar: "منصة شخصية تعبّر عن رأي صاحبها", en: "A personal platform expressing the views of its owner" },
  copyrightLine: { ar: "© {year} آخر الأخبار مع خالد نصار", en: "© {year} Latest News with Khaled Nassar" },
};

export const identityGroup: SettingsGroup<IdentityValue> = {
  key: "identity",
  permission: "siteIdentity",
  tags: [CACHE_TAGS.settings("identity")],
  defaults: IDENTITY_DEFAULTS,
  mediaOwnerId: "00000000-0000-4000-8000-5e7700000001",
  mediaFields: [{ field: "logoMediaId", role: "logo" }],
  check(value) {
    const colour = brandColourVerdict(value.brandColour);
    if (colour.verdict === "blocked") throw new BrandColourLowContrastError(colour);
    for (const line of [value.copyrightLine.ar, value.copyrightLine.en]) {
      if (placeholdersIn(line).some((name) => !(COPYRIGHT_PLACEHOLDERS as readonly string[]).includes(name))) {
        throw new TemplatePlaceholderInvalidError("copyrightLine", COPYRIGHT_PLACEHOLDERS);
      }
    }
  },
  summary: (value) => ({ siteName: value.siteName, defaultTheme: value.defaultTheme, brandColour: value.brandColour, hasLogo: value.logoMediaId !== null }),
  fieldLabels: {
    siteName: { ar: "اسم الموقع", en: "Site name" },
    headerName: { ar: "الاسم في الهيدر", en: "Header name" },
    headerSecondLine: { ar: "السطر الثاني", en: "Second line" },
    letterMark: { ar: "حرف الاسم", en: "Letter mark" },
    logoMediaId: { ar: "الشعار", en: "Logo" },
    brandColour: { ar: "لون العلامة", en: "Brand colour" },
    defaultTheme: { ar: "المظهر الافتراضي", en: "Default theme" },
    defaultLanguage: { ar: "اللغة الافتراضية", en: "Default language" },
    opinionStatement: { ar: "عبارة الرأي الشخصي", en: "Personal opinion statement" },
    copyrightLine: { ar: "سطر الحقوق", en: "Copyright line" },
  },
};
