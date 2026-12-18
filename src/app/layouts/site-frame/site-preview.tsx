"use client";

import { useEffect, useState, type CSSProperties } from "react";
import { createI18n } from "@/shared/i18n/create-i18n";
import { AboutBio, AboutExperience, AboutHero, AboutSection, OpinionStatement } from "@/features/about-page";
import { previewAboutView, previewFrameView, previewMessageOf, type AboutPreviewDraft, type PreviewDraft } from "@/shared/lib/settings-preview";
import { menuLabel } from "./menu-label";
import { SiteFooter } from "./site-footer";
import { SiteHeader, type MenuEntry } from "./site-header";

/** Listens for the draft from the settings form and draws the header, a sample article card and the footer. */
export function SitePreview() {
  const [draft, setDraft] = useState<PreviewDraft | null>(null);

  useEffect(() => {
    const onMessage = (event: MessageEvent) => {
      const message = previewMessageOf(event, window.location.origin);
      if (message?.type === "kn-preview:draft" && event.source === window.parent) setDraft(message.draft);
    };
    window.addEventListener("message", onMessage);
    window.parent.postMessage({ type: "kn-preview:ready" }, window.location.origin);
    return () => window.removeEventListener("message", onMessage);
  }, []);

  // Waiting for the form's draft. The empty page still has a main landmark and an h1: axe also checks the
  // iframe when it scans the settings screen. The dashboard's language isn't known here, so both are given.
  if (!draft)
    return (
      <main aria-busy="true" className="min-h-dvh">
        <h1 className="sr-only">معاينة · Preview</h1>
      </main>
    );
  if (draft.kind === "about") return <AboutPreview draft={draft} />;
  const frame = previewFrameView(draft);
  const { t } = createI18n(draft.language);
  const tokens = draft.theme === "dark" ? frame.brandTokens.dark : frame.brandTokens.light;
  const style = { "--primary": tokens.primary, "--primary-foreground": tokens.primaryForeground, "--ring": tokens.ring, "--primary-soft": tokens.primarySoft } as CSSProperties;
  const words = Object.fromEntries((["home", "brief", "files", "opinion", "long_reads", "sections", "works", "about"] as const).map((key) => [key, t(`site.frame.menuItems.${key}`)]));
  const menu: MenuEntry[] = frame.menu.map((item) => ({ ...item, text: menuLabel(item, words) }));
  return (
    // inert: the preview is for looking; its links and buttons do nothing.
    <div inert lang={draft.language} dir={draft.language === "ar" ? "rtl" : "ltr"} data-theme={draft.theme} style={style} className="min-h-dvh bg-background text-foreground">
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
          reading: { group: t("readingPreferences.label"), dark: t("readingPreferences.dark"), smaller: t("readingPreferences.smaller"), larger: t("readingPreferences.larger") },
        }}
      />
      <main className="site-wrap flex flex-col gap-4 py-6">
        <article className="flex flex-col gap-2 rounded-xl border border-border bg-card p-4">
          <span className="text-xs font-bold text-primary">{t("site.frame.preview.label")}</span>
          <h1 className="font-display text-xl font-bold">{t("site.frame.preview.headline")}</h1>
          <p className="text-sm text-muted-foreground">{t("site.frame.preview.summary")}</p>
          <span className="w-fit rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground">{t("site.frame.preview.button")}</span>
        </article>
      </main>
      <SiteFooter frame={frame} menu={menu} labels={{ menu: t("site.frame.footerMenu"), pages: t("site.frame.footerPages"), social: t("site.frame.social"), links: t("site.frame.footerLinks", { returnObjects: true }), networks: t("site.frame.networks", { returnObjects: true }) }} />
    </div>
  );
}

/** The About page from the unsaved About settings (spec 08 §8.1, edit-about-page), in the site's default look. */
function AboutPreview({ draft }: { draft: AboutPreviewDraft }) {
  const page = previewAboutView(draft);
  const { t } = createI18n(draft.language);
  return (
    <div inert lang={draft.language} dir={draft.language === "ar" ? "rtl" : "ltr"} data-theme={draft.theme} className="min-h-dvh bg-background text-foreground">
      <main className="site-read flex flex-col gap-10 py-8">
        <AboutHero page={page} labels={{ socials: t("about.socials"), networks: t("site.frame.networks", { returnObjects: true }) }} />
        {page.sections.map((key) => {
          if (key === "bio")
            return (
              <AboutBio
                key={key}
                page={page}
                labels={{ title: t("about.sections.bio"), specialities: t("about.specialities"), video: { play: t("about.video.play"), title: t("about.video.title", { name: page.name }), opensFrom: t(`about.video.opensFrom.${page.introVideo?.provider ?? "youtube"}`) } }}
              />
            );
          if (key === "experience") return <AboutExperience key={key} page={page} labels={{ title: t("about.sections.experience"), experience: t("about.experience"), awards: t("about.awards"), present: t("about.present") }} />;
          if (key === "articles")
            return (
              <AboutSection key={key} id="articles" title={t("about.sections.articles")}>
                <p className="rounded-lg border border-dashed border-border p-6 text-center text-muted-foreground">{t("about.previewArticles")}</p>
              </AboutSection>
            );
          return null;
        })}
        <OpinionStatement text={page.opinionStatement} note={t("about.statementNote")} />
      </main>
    </div>
  );
}
