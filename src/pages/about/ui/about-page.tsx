import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { AboutBio, AboutExperience, AboutHero, AboutSection, OpinionStatement } from "@/features/about-page";
import { ContactForm } from "@/features/contact-form";
import { CollectionArticleList, CollectionEmpty, JsonLd, LoadMoreLink } from "@/features/taxonomy-pages";
import { loadAboutPage, loadArticleCards } from "@/server/composition/public-about";
import { loadArticles } from "@/server/composition/public-collections";
import { loadPublisherProfile } from "@/server/composition/public-seo";
import { COLLECTION_PAGE_SIZE, collectionParams } from "@/shared/collection/collection-params";
import { QueryView } from "@/shared/collection/query-view";
import type { AboutPageView } from "@/shared/contracts/about-page.contract";
import { isLanguage, type Language } from "@/shared/config/languages";
import { createI18n } from "@/shared/i18n/create-i18n";

type Props = { params: Promise<{ language: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> };

async function resolveLanguage(params: Props["params"]): Promise<Language> {
  const { language } = await params;
  // The build placeholder isn't a language: it answers not found before any read (ADR 015).
  if (!isLanguage(language)) notFound();
  return language;
}

/**
 * /{lang}/about (R-PAGE-01, spec 08 §8.3): the journalist, then the sections in the order and visibility
 * saved in Settings → About page, then the personal opinion statement. Complete HTML on the first visit;
 * only "Load more" (?page=N) streams in (ADR 015).
 */
export async function AboutPage({ params, searchParams }: Props) {
  const language = await resolveLanguage(params);
  const { t } = createI18n(language);
  const [page, publisher] = await Promise.all([loadAboutPage(language), loadPublisherProfile(language)]);
  return (
    <main className="site-read flex flex-col gap-[26px] py-8">
      <JsonLd data={publisher.aboutPage} />
      <AboutHero page={page} labels={{ socials: t("about.socials"), networks: t("site.frame.networks", { returnObjects: true }) }} />
      {page.sections.map((key) => {
        if (key === "bio")
          return (
            <AboutBio
              key={key}
              page={page}
              labels={{
                title: t("about.sections.bio"),
                specialities: t("about.specialities"),
                video: { play: t("about.video.play"), title: t("about.video.title", { name: page.name }), opensFrom: t(`about.video.opensFrom.${page.introVideo?.provider ?? "youtube"}`) },
              }}
            />
          );
        if (key === "experience") return <AboutExperience key={key} page={page} labels={{ title: t("about.sections.experience"), experience: t("about.experience"), awards: t("about.awards"), present: t("about.present") }} />;
        if (key === "articles")
          return (
            <AboutSection key={key} id="articles" title={t("about.sections.articles")}>
              <QueryView searchParams={searchParams} parse={collectionParams}>
                {({ page: listPage }) => <AboutArticles language={language} about={page} page={listPage} />}
              </QueryView>
            </AboutSection>
          );
        // Spec 09 §2.10: the contact form is the About page's "contact" section.
        if (key === "contact")
          return (
            <div key={key} id="contact">
              <ContactForm language={language} labels={t("contact", { returnObjects: true })} />
            </div>
          );
        // Works, reviews and request are spec 10's slots.
        return null;
      })}
      <OpinionStatement text={page.opinionStatement} note={t("about.statementNote")} />
    </main>
  );
}

/** The selected articles first, then every article in the language, first 10 × `page`, with "Load more". */
async function AboutArticles({ language, about, page }: { language: Language; about: AboutPageView; page: number }) {
  const { t } = createI18n(language);
  const [selected, all] = await Promise.all([loadArticleCards(language, about.selectedArticleIds), loadArticles({ language, page: 1, pageSize: COLLECTION_PAGE_SIZE * page })]);
  const chosen = new Set(selected.map((article) => article.id));
  const rest = all.items.filter((article) => !chosen.has(article.id));
  if (selected.length === 0 && rest.length === 0) return <CollectionEmpty message={t("about.empty")} action={{ href: `/${language}`, label: t("collection.backHome") }} />;
  return (
    <>
      {selected.length > 0 ? (
        <div className="flex flex-col gap-3">
          <h3 className="font-semibold">{t("about.selected")}</h3>
          <CollectionArticleList language={language} articles={selected} narrow />
        </div>
      ) : null}
      {rest.length > 0 ? (
        <div className="flex flex-col gap-3">
          {selected.length > 0 ? <h3 className="font-semibold">{t("about.allArticles")}</h3> : null}
          <CollectionArticleList language={language} articles={rest} narrow />
        </div>
      ) : null}
      <LoadMoreLink language={language} basePath={`/${language}/about`} page={page} group="all" shown={all.items.length} total={all.meta.total} />
    </>
  );
}

/**
 * Title is the journalist's name (the site's title template adds the site name); description from the short bio.
 * It reads no `searchParams`: that would make the metadata request-time, and Next.js would stream it into the
 * body instead of the <head> (ADR 015). `?page=N` views point their canonical at /about instead.
 */
export async function generateAboutMetadata({ params }: Props): Promise<Metadata> {
  const { language } = await params;
  if (!isLanguage(language)) return {};
  const page = await loadAboutPage(language);
  const { t } = createI18n(language);
  const path = `/${language}/about`;
  const description = page.shortBio || t("about.description", { name: page.name });
  return {
    title: t("about.title", { name: page.name }),
    description,
    alternates: { canonical: path, languages: { "ar-KW": "/ar/about", "en-US": "/en/about", "x-default": "/ar/about" } },
    openGraph: { type: "profile", url: path, title: page.name, description, ...(page.photo ? { images: [{ url: page.photo.url, width: page.photo.width, height: page.photo.height, alt: page.photo.alt }] } : {}) },
  };
}
