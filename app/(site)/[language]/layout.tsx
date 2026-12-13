import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { language as rootLanguage } from "next/root-params";
import "@/app/styles/index.css";
import { fontVariables } from "@/app/fonts";
import { directionOf, isLanguage } from "@/shared/config/languages";
import { FrameHead, SiteFrame } from "@/app/layouts/site-frame";
import { loadHomeLayout, loadSiteFrame } from "@/server/composition/public-site-frame";
import { serverTheme } from "@/shared/lib/reading-preferences";
import { loadSeoDefaults } from "@/server/composition/public-seo";
import { siteMetadata } from "@/app/layouts/site-frame/site-metadata";
import { isBuildPlaceholder } from "@/shared/routing/build-placeholder";

export { placeholderLanguageParams as generateStaticParams } from "@/shared/routing/build-placeholder";

export async function generateMetadata(): Promise<Metadata> {
  const language = (await rootLanguage()) ?? "";
  if (!isLanguage(language)) return {};
  return siteMetadata(await loadSeoDefaults(language));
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
  const [frame, homeBlocks] = await Promise.all([loadSiteFrame(raw), loadHomeLayout()]);
  return (
    // The before-paint script may change data-theme from the reader's saved choice.
    <html lang={raw} dir={directionOf(raw)} className={fontVariables} data-theme={serverTheme(frame.defaultTheme)} suppressHydrationWarning>
      <head>
        <FrameHead frame={frame} />
      </head>
      <body className="min-h-dvh font-sans antialiased">
        <SiteFrame frame={frame} breakingOnHome={homeBlocks.includes("breaking")}>
          {children}
        </SiteFrame>
      </body>
    </html>
  );
}
