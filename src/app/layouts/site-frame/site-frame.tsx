import { Suspense, type ReactNode } from "react";
import { BreakingBanner } from "@/features/breaking-banner";
import type { SiteFrameView } from "@/shared/contracts/site-frame.contract";
import { createI18n } from "@/shared/i18n/create-i18n";
import { AnalyticsTag } from "./analytics-tag";
import { ConsentBar } from "./consent-bar";
import { LanguageSuggestion } from "./language-suggestion";
import { menuLabel } from "./menu-label";
import { SiteFooter } from "./site-footer";
import { SiteHeader, type MenuEntry } from "./site-header";
import { UnavailableNote } from "./unavailable-note";

/**
 * The public frame around every page (spec 08 §8.3): skip link, header, notes, the page, footer and the
 * consent bar. The words come from the locale files; names, colours and the menu from the settings.
 * The breaking bar (spec 06 §8.3) is fetched by the reader's browser; `breakingOnHome` is false when the
 * owner hid the home page's breaking block, so the bar stays off the home page too.
 */
export function SiteFrame({ frame, breakingOnHome = true, children }: { frame: SiteFrameView; breakingOnHome?: boolean; children: ReactNode }) {
  const { t } = createI18n(frame.language);
  const other = frame.language === "ar" ? "en" : "ar";
  const words = {
    home: t("site.frame.menuItems.home"),
    brief: t("site.frame.menuItems.brief"),
    files: t("site.frame.menuItems.files"),
    opinion: t("site.frame.menuItems.opinion"),
    long_reads: t("site.frame.menuItems.long_reads"),
    sections: t("site.frame.menuItems.sections"),
    works: t("site.frame.menuItems.works"),
    about: t("site.frame.menuItems.about"),
  };
  const menu: MenuEntry[] = frame.menu.map((item) => ({ ...item, text: menuLabel(item, words) }));
  return (
    <>
      <a href="#main-content" className="sr-only z-50 rounded-lg bg-primary px-4 py-3 font-semibold text-primary-foreground focus:not-sr-only focus:fixed focus:start-2 focus:top-2">
        {t("site.frame.skipToContent")}
      </a>
      <SiteHeader
        frame={frame}
        menu={menu}
        labels={{
          home: t("site.frame.home"),
          mainMenu: t("site.frame.mainMenu"),
          menu: t("site.frame.menu"),
          closeMenu: t("site.frame.closeMenu"),
          languageSwitch: t("site.frame.languageSwitch"),
          search: t("search.title"),
          reading: {
            group: t("readingPreferences.label"),
            dark: t("readingPreferences.dark"),
            smaller: t("readingPreferences.smaller"),
            larger: t("readingPreferences.larger"),
          },
        }}
      />
      <BreakingBanner
        language={frame.language}
        showOnHome={breakingOnHome}
        labels={{ breaking: t("breaking.banner.label"), minutesAgo: t("breaking.banner.minutesAgo", { n: "{n}" }), hoursAgo: t("breaking.banner.hoursAgo", { n: "{n}" }), dismiss: t("breaking.banner.dismiss") }}
      />
      <Suspense fallback={null}>
        <UnavailableNote labels={{ ar: t("site.frame.unavailable.ar"), en: t("site.frame.unavailable.en"), close: t("site.frame.unavailable.close") }} />
        <LanguageSuggestion
          language={frame.language}
          defaultLanguage={frame.defaultLanguage}
          other={other}
          labels={{ text: t("site.frame.suggestion.text"), switch: t("site.frame.suggestion.switch"), dismiss: t("site.frame.suggestion.dismiss") }}
        />
      </Suspense>
      <div id="main-content" tabIndex={-1} className="outline-none">
        {children}
      </div>
      <SiteFooter frame={frame} menu={menu} labels={{ menu: t("site.frame.footerMenu"), pages: t("site.frame.footerPages"), social: t("site.frame.social"), links: t("site.frame.footerLinks", { returnObjects: true }), networks: t("site.frame.networks", { returnObjects: true }) }} />
      <ConsentBar
        privacyHref={`/${frame.language}/privacy`}
        labels={{ text: t("consent.text"), accept: t("consent.accept"), decline: t("consent.decline"), privacy: t("consent.privacy"), label: t("consent.label") }}
      />
      {frame.measurementId ? <AnalyticsTag measurementId={frame.measurementId} language={frame.language} /> : null}
    </>
  );
}
