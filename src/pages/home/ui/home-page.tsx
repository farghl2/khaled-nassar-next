import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { JsonLd } from "@/features/taxonomy-pages";
import { loadPublisherProfile, loadSeoDefaults } from "@/server/composition/public-seo";
import { loadHomeLayout } from "@/server/composition/public-site-frame";
import { isLanguage } from "@/shared/config/languages";
import { createI18n } from "@/shared/i18n/create-i18n";
import { HOME_BLOCK_VIEWS, LeadStory } from "./home-blocks";

/**
 * Public home page (spec 08 §2.1): the lead story first, then the blocks in the order and visibility the
 * journalist saved on the Navigation screen. The build placeholder answers not found before any read (ADR 015).
 */
export async function HomePage({ params }: { params: Promise<{ language: string }> }) {
  const { language } = await params;
  if (!isLanguage(language)) notFound();
  const { t } = createI18n(language);
  const [blocks, publisher] = await Promise.all([loadHomeLayout(), loadPublisherProfile(language)]);

  return (
    <main className="mx-auto flex max-w-6xl flex-col gap-10 px-4 py-8">
      <JsonLd data={publisher.home} />
      <h1 className="sr-only">{t("site.name")}</h1>
      <LeadStory language={language} />
      {blocks.map((key) => {
        const Block = HOME_BLOCK_VIEWS[key];
        return Block ? <Block key={key} language={language} /> : null;
      })}
    </main>
  );
}

/**
 * The home page's own title and description from the SEO settings (spec 08 §8.3); hreflang to both
 * homes, x-default Arabic.
 */
export async function generateHomeMetadata({ params }: { params: Promise<{ language: string }> }): Promise<Metadata> {
  const { language } = await params;
  if (!isLanguage(language)) return {};
  const seo = await loadSeoDefaults(language);
  const path = `/${language}`;
  return {
    title: { absolute: seo.homeTitle },
    description: seo.homeDescription,
    alternates: { canonical: path, languages: { "ar-KW": "/ar", "en-US": "/en", "x-default": "/ar" } },
    openGraph: {
      type: "website",
      siteName: seo.siteName,
      locale: language === "ar" ? "ar_KW" : "en_US",
      url: path,
      title: seo.homeTitle,
      description: seo.homeDescription,
      ...(seo.shareImage ? { images: [seo.shareImage] } : {}),
    },
  };
}
