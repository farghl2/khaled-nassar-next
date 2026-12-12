import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { language as rootLanguage } from "next/root-params";
import "@/app/styles/index.css";
import { fontVariables } from "@/app/fonts";
import { DEFAULT_LANGUAGE, directionOf, isLanguage } from "@/shared/config/languages";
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

/** Root layout of the public site: language and direction come from the /ar or /en segment. */
export default async function SiteLayout({ children }: LayoutProps<"/[language]">) {
  const raw = (await rootLanguage()) ?? "";
  // The build placeholder gets an empty Arabic frame; its pages answer not found (ADR 015).
  if (!isLanguage(raw) && !isBuildPlaceholder(raw)) notFound();
  const language = isLanguage(raw) ? raw : DEFAULT_LANGUAGE;
  return (
    <html lang={language} dir={directionOf(language)} className={fontVariables} data-theme="light">
      <body className="min-h-dvh font-sans antialiased">{children}</body>
    </html>
  );
}
