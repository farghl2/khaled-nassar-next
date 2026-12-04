import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Hash } from "lucide-react";
import { CollectionHeader, JsonLd } from "@/features/taxonomy-pages";
import { collectionParams } from "@/shared/collection/collection-params";
import { collectionJsonLd, collectionMetadata } from "@/shared/collection/collection-seo";
import { publicEnv } from "@/shared/config/env";
import { createI18n } from "@/shared/i18n/create-i18n";
import { QueryView } from "@/shared/collection/query-view";
import { hasArticlesIn, otherLanguage } from "../model/collection-data";
import { resolveTag, type CollectionParams, type CollectionSearch } from "../model/resolve";
import { CollectionList } from "./collection-body";

type Props = { params: CollectionParams; searchParams: CollectionSearch };

/** /{lang}/tags/{slug} (R-NAV-04): exists in a language only with a published article in it (spec 04 §2.10). */
export function TagPage(props: Props) {
  return (
    <main className="mx-auto flex min-h-dvh max-w-5xl flex-col gap-6 px-4 py-8">
      <TagContent {...props} />
    </main>
  );
}

async function TagContent({ params, searchParams }: Props) {
  const { language, tag } = await resolveTag(params);
  // A tag page exists in a language only with a published article there (spec 04 §2.10).
  if (!(await hasArticlesIn(language, { tagId: tag.id }))) notFound();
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
      <QueryView searchParams={searchParams} parse={collectionParams}>
        {({ page, group }) => <CollectionList language={language} filter={{ tagId: tag.id }} basePath={path} page={page} group={group} emptyMessage={t("collection.emptyType")} />}
      </QueryView>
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
