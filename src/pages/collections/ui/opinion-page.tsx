import type { Metadata } from "next";
import Link from "next/link";
import { MessageSquareQuote } from "lucide-react";
import { CollectionHeader, CollectionSkeleton, JsonLd } from "@/features/taxonomy-pages";
import { loadPublicSections } from "@/server/composition/public-collections";
import { TYPE_GROUPS, collectionParams } from "@/shared/collection/collection-params";
import { collectionJsonLd, collectionMetadata } from "@/shared/collection/collection-seo";
import { publicEnv } from "@/shared/config/env";
import type { Language } from "@/shared/config/languages";
import { createI18n } from "@/shared/i18n/create-i18n";
import { QueryView } from "@/shared/collection/query-view";
import { hasArticlesIn, otherLanguage } from "../model/collection-data";
import { resolveLanguage } from "../model/resolve";
import { CollectionList } from "./collection-body";

type Props = { params: Promise<{ language: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> };
const VIEWS = { types: TYPE_GROUPS.views };

/** /{lang}/opinion (R-NAV-02): opinion and analysis together, with links to the sections. */
export function OpinionPage(props: Props) {
  return (
    <main className="mx-auto flex min-h-dvh max-w-5xl flex-col gap-6 px-4 py-8">
      <OpinionContent {...props} />
    </main>
  );
}

async function OpinionContent({ params, searchParams }: Props) {
  const language = await resolveLanguage((await params).language);
  const { t } = createI18n(language);
  const path = `/${language}/opinion`;
  return (
    <>
      <JsonLd data={collectionJsonLd({ siteUrl: publicEnv.NEXT_PUBLIC_SITE_URL, language, path, name: t("collection.opinionTitle"), description: t("collection.descriptionOpinion"), breadcrumbs: [{ name: t("collection.home"), path: `/${language}` }, { name: t("collection.opinionTitle"), path }] })} />
      <CollectionHeader label={t("collection.opinionLabel")} icon={MessageSquareQuote} title={t("collection.opinionTitle")} />
      <QueryView searchParams={searchParams} parse={collectionParams} fallback={<CollectionSkeleton />}>
        {({ page }) => <OpinionList language={language} path={path} page={page} />}
      </QueryView>
    </>
  );
}

/** Links to the sections with articles, then opinion and analysis, first 10 × `page`. */
async function OpinionList({ language, path, page }: { language: Language; path: string; page: number }) {
  const { t } = createI18n(language);
  const withArticles = (await loadPublicSections(language)).filter((section) => section.hasArticles);
  return (
    <>
      {withArticles.length > 0 ? (
        <nav aria-label={t("collection.sectionsLabel")} className="-mx-4 overflow-x-auto px-4">
          <ul className="flex w-max gap-2">
            {withArticles.map((section) => (
              <li key={section.id}>
                <Link href={`/${language}/sections/${section.slug}`} className="inline-flex min-h-11 items-center rounded-full border border-border px-4 text-sm hover:border-primary">
                  {language === "en" ? section.nameEn : section.nameAr}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      ) : null}
      <CollectionList language={language} filter={VIEWS} basePath={path} page={page} group="all" withFilter={false} emptyMessage={t("collection.emptyOpinion")} />
    </>
  );
}

export async function generateOpinionMetadata({ params, searchParams }: Props): Promise<Metadata> {
  const language = await resolveLanguage((await params).language);
  const { page } = collectionParams(await searchParams);
  const { t } = createI18n(language);
  const other = otherLanguage(language);
  const [hasHere, hasOther] = await Promise.all([hasArticlesIn(language, VIEWS), hasArticlesIn(other, VIEWS)]);
  return collectionMetadata({
    language,
    title: t("collection.opinionTitle"),
    description: t("collection.descriptionOpinion"),
    path: `/${language}/opinion`,
    otherLanguagePath: hasOther ? `/${other}/opinion` : null,
    indexable: hasHere && page === 1,
  });
}
