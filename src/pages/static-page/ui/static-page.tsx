import type { Metadata } from "next";
import { notFound, permanentRedirect } from "next/navigation";
import { OpinionStatement } from "@/features/about-page";
import { ContactForm } from "@/features/contact-form";
import { ConsentControls, CreditsList, PageBody, pageDate } from "@/features/static-pages";
import { JsonLd } from "@/features/taxonomy-pages";
import { loadRedirect } from "@/server/composition/public-collections";
import { loadImageCredits, loadPublishedPage } from "@/server/composition/public-pages";
import { loadSiteFrame } from "@/server/composition/public-site-frame";
import { siteUrl } from "@/server/composition/composition-root";
import { isLanguage, type Language } from "@/shared/config/languages";
import { createI18n } from "@/shared/i18n/create-i18n";
import { isBuildPlaceholder } from "@/shared/routing/build-placeholder";
import type { PageBlockDto } from "@/shared/contracts/pages.contract";

type Props = { params: Promise<{ language: string; slug: string }> };

/** The published page, or an old address's permanent redirect, or 404 (spec 08 §8.3). */
async function resolvePage(params: Props["params"]) {
  const { language, slug } = await params;
  // The build placeholder answers not found before any read (ADR 015).
  if (!isLanguage(language) || isBuildPlaceholder(slug)) notFound();
  const page = await loadPublishedPage(language, slug);
  if (page) return { language, page };
  const redirect = await loadRedirect(`/${language}/${slug}`);
  if (redirect) permanentRedirect(redirect.toPath);
  notFound();
}

/** Plain text of the first paragraph, for the description. */
function firstParagraph(blocks: readonly PageBlockDto[]): string {
  const paragraph = blocks.find((block) => block.type === "paragraph");
  const text = paragraph?.type === "paragraph" ? paragraph.content.map((run) => run.text).join("").trim() : "";
  return text.length > 160 ? `${text.slice(0, 157).trimEnd()}…` : text;
}

/**
 * /{lang}/{slug} (R-PAGE-02, R-PAGE-04, spec 08 §8.3): a policy or info page, complete HTML on the first
 * visit. The privacy page adds the analytics choice, the credits page the generated list; every page
 * ends with the personal opinion statement. Drafts, unpublished and unknown slugs answer 404.
 */
export async function StaticPage({ params }: Props) {
  const { language, page } = await resolvePage(params);
  const { t } = createI18n(language);
  const [frame, credits] = await Promise.all([loadSiteFrame(language), page.kind === "credits" ? loadImageCredits(language) : Promise.resolve([])]);
  const url = new URL(`/${language}/${page.slug}`, siteUrl()).toString();
  return (
    <main id="content" className="site-read flex flex-col gap-4 py-8">
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "WebPage",
          name: page.title,
          url,
          inLanguage: language === "ar" ? "ar-KW" : "en-US",
          ...(page.contentUpdatedAt ? { dateModified: new Date(page.contentUpdatedAt).toISOString() } : {}),
        }}
      />
      <header className="flex flex-col gap-2">
        <h1 className="font-display text-[2rem] font-bold leading-tight">{page.title}</h1>
        {page.contentUpdatedAt ? (
          <p className="text-sm text-muted-foreground">
            {t("staticPages.lastUpdated")}{" "}
            <time dateTime={new Date(page.contentUpdatedAt).toISOString()}>{pageDate(page.contentUpdatedAt, language)}</time>
          </p>
        ) : null}
      </header>
      <PageBody blocks={page.body} />
      {page.kind === "privacy" ? <ConsentControls labels={t("staticPages.consent", { returnObjects: true })} /> : null}
      {page.kind === "credits" ? <CreditsList credits={credits} labels={t("staticPages.credits", { returnObjects: true })} /> : null}
      {/* Spec 09 §2.10: the contact form under the contact page's text. */}
      {page.kind === "contact" ? <ContactForm language={language} labels={t("contact", { returnObjects: true })} /> : null}
      <OpinionStatement text={frame.footer.statement} />
    </main>
  );
}

export async function generateStaticPageMetadata({ params }: Props): Promise<Metadata> {
  const { language, slug } = await params;
  if (!isLanguage(language) || isBuildPlaceholder(slug)) return {};
  const page = await loadPublishedPage(language as Language, slug);
  if (!page) return {};
  const path = `/${language}/${page.slug}`;
  const description = firstParagraph(page.body) || undefined;
  return {
    title: page.title,
    ...(description ? { description } : {}),
    alternates: { canonical: path, languages: { "ar-KW": `/ar/${page.slug}`, "en-US": `/en/${page.slug}`, "x-default": `/ar/${page.slug}` } },
    openGraph: { type: "website", url: path, title: page.title, ...(description ? { description } : {}) },
  };
}
