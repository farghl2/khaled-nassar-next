import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { BookOpenCheck } from "lucide-react";
import { RequestCta, ReviewCards, WorkFilters, WorksGrid, worksFilterFrom, worksHref, worksJsonLd, worksLabels, type WorksFilter } from "@/features/works-public";
import { CollectionHeader, JsonLd } from "@/features/taxonomy-pages";
import { loadAboutPage } from "@/server/composition/public-about";
import { loadAboutWorks, loadPublicReviews, loadPublicWorks } from "@/server/composition/public-works";
import { collectionMetadata } from "@/shared/collection/collection-seo";
import { QueryView } from "@/shared/collection/query-view";
import { publicEnv } from "@/shared/config/env";
import { isLanguage, type Language } from "@/shared/config/languages";
import { createI18n } from "@/shared/i18n/create-i18n";

type Props = { params: Promise<{ language: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> };

async function languageOf(params: Props["params"]): Promise<Language> {
  const { language } = await params;
  if (!isLanguage(language)) notFound();
  return language;
}

/**
 * /{lang}/works (R-WORK-01, R-WORK-02, spec 10 §8): every shown book, featured first, with kind and language
 * filters as links (?kind=&language=), the reviews and the request link. Not found while no work is shown.
 */
export async function WorksPage({ params, searchParams }: Props) {
  const language = await languageOf(params);
  const { t } = createI18n(language);
  const [about, all, reviews] = await Promise.all([loadAboutPage(language), loadPublicWorks(language), loadPublicReviews(language)]);
  if (all.total === 0) notFound();
  const labels = worksLabels(language);
  return (
    <main className="site-wrap flex flex-col gap-[18px] py-8">
      <JsonLd data={worksJsonLd({ siteUrl: publicEnv.NEXT_PUBLIC_SITE_URL, language, name: t("works.title"), works: all.works, personId: new URL("/#person", publicEnv.NEXT_PUBLIC_SITE_URL).toString() })} />
      <CollectionHeader label={about.name} icon={BookOpenCheck} title={t("works.title")} description={t("works.intro")} />
      <RequestCta language={language} labels={labels.request} />
      <QueryView searchParams={searchParams} parse={worksFilterFrom}>
        {(filter) => <FilteredWorks language={language} filter={filter} />}
      </QueryView>
      {reviews.length > 0 ? (
        <section aria-labelledby="reviews-title" className="flex flex-col gap-3.5">
          <h2 id="reviews-title" className="font-display text-[1.3rem] font-bold">
            {t("works.reviews.title")}
          </h2>
          <ReviewCards reviews={reviews} language={language} labels={labels.reviews} />
        </section>
      ) : null}
    </main>
  );
}

async function FilteredWorks({ language, filter }: { language: Language; filter: WorksFilter }) {
  const { t } = createI18n(language);
  const labels = worksLabels(language);
  const { works } = await loadPublicWorks(language, filter);
  return (
    <section aria-labelledby="works-list-title" className="flex flex-col gap-3">
      <h2 id="works-list-title" className="sr-only">
        {t("works.listTitle")}
      </h2>
      <WorkFilters language={language} filter={filter} labels={labels.filters} />
      <p role="status" className="text-sm text-muted-foreground">
        {t("works.count", { count: works.length })}
      </p>
      {works.length > 0 ? (
        <WorksGrid works={works} language={language} labels={labels.card} />
      ) : (
        <div className="flex flex-col items-center gap-3 rounded-lg border border-dashed border-border p-8 text-center">
          <p className="text-muted-foreground">{t("works.empty")}</p>
          <Link href={worksHref(language, {})} scroll={false} className="inline-flex min-h-11 items-center font-semibold text-primary">
            {t("works.clearFilters")}
          </Link>
        </div>
      )}
    </section>
  );
}

/** Filtered views share the page's canonical; it reads no `searchParams`, so the metadata stays in <head> (ADR 015). */
export async function generateWorksMetadata({ params }: Props): Promise<Metadata> {
  const { language } = await params;
  if (!isLanguage(language)) return {};
  const { t } = createI18n(language);
  const other: Language = language === "ar" ? "en" : "ar";
  const [here, there] = await Promise.all([loadAboutWorks(language), loadAboutWorks(other)]);
  return collectionMetadata({
    language,
    title: t("works.title"),
    description: t("works.intro"),
    path: `/${language}/works`,
    otherLanguagePath: there.total > 0 ? `/${other}/works` : null,
    indexable: here.total > 0,
  });
}
