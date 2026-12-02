import { Suspense } from "react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Hash } from "lucide-react";
import { CollectionHeader, CollectionSkeleton, JsonLd } from "@/features/taxonomy-pages";
import { collectionParams } from "@/shared/collection/collection-params";
import { collectionJsonLd, collectionMetadata } from "@/shared/collection/collection-seo";
import { publicEnv } from "@/shared/config/env";
import { createI18n } from "@/shared/i18n/create-i18n";
import { hasArticlesIn, loadCollection, otherLanguage } from "../model/collection-data";
import { resolveTag, type CollectionParams, type CollectionSearch } from "../model/resolve";
import { CollectionBody } from "./collection-body";

type Props = { params: CollectionParams; searchParams: CollectionSearch };

/** /{lang}/tags/{slug} (R-NAV-04): exists in a language only with a published article in it (spec 04 §2.10). */
export function TagPage(props: Props) {
  return (
    <main className="mx-auto flex min-h-dvh max-w-5xl flex-col gap-6 px-4 py-8">
      <Suspense fallback={<CollectionSkeleton />}>
        <TagContent {...props} />
      </Suspense>
    </main>
  );
}

async function TagContent({ params, searchParams }: Props) {
  const { language, tag } = await resolveTag(params);
  const { page, group } = collectionParams(await searchParams);
  const { articles, total, available } = await loadCollection(language, { tagId: tag.id }, page, group);
  if (group === "all" && total === 0) notFound();
  const { t } = createI18n(language);
  const name = language === "en" ? tag.nameEn : tag.nameAr;
  const path = `/${language}/tags/${tag.slug}`;
  const description = t("collection.descriptionTag", { name });
  return (
    <>
      <JsonLd
        data={collectionJsonLd({
          siteUrl: publicEnv.NEXT_PUBLIC_SITE_URL,
          language,
          path,
          name,
          description,
          breadcrumbs: [{ name: t("collection.home"), path: `/${language}` }, { name, path }],
          about: { kind: tag.kind, name, wikidataId: tag.wikidataId },
        })}
      />
      <CollectionHeader label={t(`collection.kinds.${tag.kind}`)} icon={Hash} title={name} />
      <CollectionBody language={language} basePath={path} page={page} group={group} articles={articles} total={total} available={available} emptyMessage={t("collection.emptyType")} />
    </>
  );
}

export async function generateTagMetadata({ params, searchParams }: Props): Promise<Metadata> {
  const { language, tag } = await resolveTag(params);
  const { isFiltered, page } = collectionParams(await searchParams);
  const { t } = createI18n(language);
  const name = language === "en" ? tag.nameEn : tag.nameAr;
  const other = otherLanguage(language);
  const [hasHere, hasOther] = await Promise.all([hasArticlesIn(language, { tagId: tag.id }), hasArticlesIn(other, { tagId: tag.id })]);
  return collectionMetadata({
    language,
    title: name,
    description: t("collection.descriptionTag", { name }),
    path: `/${language}/tags/${tag.slug}`,
    otherLanguagePath: hasOther ? `/${other}/tags/${tag.slug}` : null,
    indexable: hasHere && !isFiltered && page === 1,
  });
}
