import { Suspense } from "react";
import type { Metadata } from "next";
import { FolderTree } from "lucide-react";
import { CollectionHeader, CollectionSkeleton, JsonLd } from "@/features/taxonomy-pages";
import { collectionParams } from "@/shared/collection/collection-params";
import { collectionJsonLd, collectionMetadata } from "@/shared/collection/collection-seo";
import { publicEnv } from "@/shared/config/env";
import { createI18n } from "@/shared/i18n/create-i18n";
import { hasArticlesIn, loadCollection, otherLanguage } from "../model/collection-data";
import { resolveSection, type CollectionParams, type CollectionSearch } from "../model/resolve";
import { CollectionBody } from "./collection-body";

type Props = { params: CollectionParams; searchParams: CollectionSearch };

/** /{lang}/sections/{slug} (R-NAV-01): latest first, type filter, "Load more". */
export function SectionPage(props: Props) {
  return (
    <main className="mx-auto flex min-h-dvh max-w-5xl flex-col gap-6 px-4 py-8">
      <Suspense fallback={<CollectionSkeleton />}>
        <SectionContent {...props} />
      </Suspense>
    </main>
  );
}

async function SectionContent({ params, searchParams }: Props) {
  const { language, section } = await resolveSection(params);
  const { page, group } = collectionParams(await searchParams);
  const { t } = createI18n(language);
  const name = language === "en" ? section.nameEn : section.nameAr;
  const description = (language === "en" ? section.descriptionEn : section.descriptionAr) ?? t("collection.descriptionSection", { name });
  const path = `/${language}/sections/${section.slug}`;
  const { articles, total, available } = await loadCollection(language, { sectionId: section.id }, page, group);
  const breadcrumbs = [{ name: t("collection.home"), path: `/${language}` }, { name, path }];
  return (
    <>
      <JsonLd data={collectionJsonLd({ siteUrl: publicEnv.NEXT_PUBLIC_SITE_URL, language, path, name, description, breadcrumbs })} />
      <CollectionHeader label={t("collection.sectionLabel")} icon={FolderTree} title={name} description={language === "en" ? section.descriptionEn : section.descriptionAr} />
      <CollectionBody language={language} basePath={path} page={page} group={group} articles={articles} total={total} available={available} emptyMessage={t("collection.emptySection")} />
    </>
  );
}

export async function generateSectionMetadata({ params, searchParams }: Props): Promise<Metadata> {
  const { language, section } = await resolveSection(params);
  const { isFiltered, page } = collectionParams(await searchParams);
  const { t } = createI18n(language);
  const name = language === "en" ? section.nameEn : section.nameAr;
  const other = otherLanguage(language);
  const [hasHere, hasOther] = await Promise.all([hasArticlesIn(language, { sectionId: section.id }), hasArticlesIn(other, { sectionId: section.id })]);
  return collectionMetadata({
    language,
    title: name,
    description: (language === "en" ? section.descriptionEn : section.descriptionAr) ?? t("collection.descriptionSection", { name }),
    path: `/${language}/sections/${section.slug}`,
    otherLanguagePath: hasOther ? `/${other}/sections/${section.slug}` : null,
    indexable: hasHere && !isFiltered && page === 1,
  });
}

