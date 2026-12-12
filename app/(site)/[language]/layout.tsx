import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { language as rootLanguage } from "next/root-params";
import "@/app/styles/index.css";
import { fontVariables } from "@/app/fonts";
import { directionOf, isLanguage } from "@/shared/config/languages";
import { FrameHead, SiteFrame } from "@/app/layouts/site-frame";
import { loadSiteFrame } from "@/server/composition/public-site-frame";
import { serverTheme } from "@/shared/lib/reading-preferences";
import { createI18n } from "@/shared/i18n/create-i18n";
import { publicEnv } from "@/shared/config/env";
import { isBuildPlaceholder } from "@/shared/routing/build-placeholder";

export { placeholderLanguageParams as generateStaticParams } from "@/shared/routing/build-placeholder";

export async function generateMetadata(): Promise<Metadata> {
  const language = (await rootLanguage()) ?? "";
  if (!isLanguage(language)) return {};
  const { t } = createI18n(language);
  return {
    title: { default: t("site.name"), template: `%s · ${t("site.name")}` },
    description: t("home.intro"),
    // Absolute URLs: search engines ignore relative hreflang and canonical links.
    metadataBase: new URL(publicEnv.NEXT_PUBLIC_SITE_URL),
    alternates: { canonical: `/${language}`, languages: { ar: "/ar", en: "/en", "x-default": "/ar" } },
  };
}

/**
 * Root layout of the public site: language and direction come from the /ar or /en segment; the frame
 * (header, menu, footer, brand colour) from the cached site settings (spec 08 §8.3).
 */
export default async function SiteLayout({ children }: LayoutProps<"/[language]">) {
  const raw = (await rootLanguage()) ?? "";
  // The build placeholder: its pages answer not found, and the build must not read settings (ADR 015, §2.22).
  if (isBuildPlaceholder(raw)) {
    return (
      <html lang="ar" dir="rtl" className={fontVariables}>
        <body>{children}</body>
      </html>
    );
  }
  if (!isLanguage(raw)) notFound();
  const frame = await loadSiteFrame(raw);
  return (
    // The before-paint script may change data-theme from the reader's saved choice.
    <html lang={raw} dir={directionOf(raw)} className={fontVariables} data-theme={serverTheme(frame.defaultTheme)} suppressHydrationWarning>
      <head>
        <FrameHead frame={frame} />
      </head>
      <body className="min-h-dvh font-sans antialiased">
        <SiteFrame frame={frame}>{children}</SiteFrame>
      </body>
    </html>
  );
}
