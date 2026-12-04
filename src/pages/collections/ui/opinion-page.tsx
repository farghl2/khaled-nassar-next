import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { MessageSquareQuote } from "lucide-react";
import { CollectionHeader, CollectionSkeleton, JsonLd } from "@/features/taxonomy-pages";
import { loadPublicSections } from "@/server/composition/public-collections";
import { TYPE_GROUPS, collectionParams } from "@/shared/collection/collection-params";
import { collectionJsonLd, collectionMetadata } from "@/shared/collection/collection-seo";
import { publicEnv } from "@/shared/config/env";
import { createI18n } from "@/shared/i18n/create-i18n";
import { hasArticlesIn, loadCollection, otherLanguage } from "../model/collection-data";
import { resolveLanguage } from "../model/resolve";
import { CollectionBody } from "./collection-body";

type Props = { params: Promise<{ language: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> };
const VIEWS = { types: TYPE_GROUPS.views };

/** /{lang}/opinion (R-NAV-02): opinion and analysis together, with links to the sections. */
export function OpinionPage(props: Props) {
  return (
    <main className="mx-auto flex min-h-dvh max-w-5xl flex-col gap-6 px-4 py-8">
      <Suspense fallback={<CollectionSkeleton />}>
        <OpinionContent {...props} />
      </Suspense>
    </main>
  );
}

async function OpinionContent({ params, searchParams }: Props) {
  const language = await resolveLanguage((await params).language);
  const { page } = collectionParams(await searchParams);
  const { t } = createI18n(language);
  const path = `/${language}/opinion`;
  const [{ articles, total }, sections] = await Promise.all([loadCollection(language, VIEWS, page, "all"), loadPublicSections(language)]);
  const withArticles = sections.filter((section) => section.hasArticles);
  return (
    <>
      <JsonLd data={collectionJsonLd({ siteUrl: publicEnv.NEXT_PUBLIC_SITE_URL, language, path, name: t("collection.opinionTitle"), description: t("collection.descriptionOpinion"), breadcrumbs: [{ name: t("collection.home"), path: `/${language}` }, { name: t("collection.opinionTitle"), path }] })} />
      <CollectionHeader label={t("collection.opinionLabel")} icon={MessageSquareQuote} title={t("collection.opinionTitle")} />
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
      <CollectionBody language={language} basePath={path} page={page} group="all" articles={articles} total={total} available={null} emptyMessage={t("collection.emptyOpinion")} />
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
