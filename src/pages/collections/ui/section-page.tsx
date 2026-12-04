import type { Metadata } from "next";
import { FolderTree } from "lucide-react";
import { CollectionHeader, JsonLd } from "@/features/taxonomy-pages";
import { collectionParams } from "@/shared/collection/collection-params";
import { collectionJsonLd, collectionMetadata } from "@/shared/collection/collection-seo";
import { publicEnv } from "@/shared/config/env";
import { createI18n } from "@/shared/i18n/create-i18n";
import { QueryView } from "@/shared/collection/query-view";
import { hasArticlesIn, otherLanguage } from "../model/collection-data";
import { resolveSection, type CollectionParams, type CollectionSearch } from "../model/resolve";
import { CollectionList } from "./collection-body";

type Props = { params: CollectionParams; searchParams: CollectionSearch };

/** /{lang}/sections/{slug} (R-NAV-01): latest first, type filter, "Load more". */
export function SectionPage(props: Props) {
  return (
    <main className="mx-auto flex min-h-dvh max-w-5xl flex-col gap-6 px-4 py-8">
      <SectionContent {...props} />
    </main>
  );
}

async function SectionContent({ params, searchParams }: Props) {
  const { language, section } = await resolveSection(params);
  const { t } = createI18n(language);
  const name = language === "en" ? section.nameEn : section.nameAr;
  const description = (language === "en" ? section.descriptionEn : section.descriptionAr) ?? t("collection.descriptionSection", { name });
  const path = `/${language}/sections/${section.slug}`;
  const breadcrumbs = [{ name: t("collection.home"), path: `/${language}` }, { name, path }];
  return (
    <>
      <JsonLd data={collectionJsonLd({ siteUrl: publicEnv.NEXT_PUBLIC_SITE_URL, language, path, name, description, breadcrumbs })} />
      <CollectionHeader label={t("collection.sectionLabel")} icon={FolderTree} title={name} description={language === "en" ? section.descriptionEn : section.descriptionAr} />
      <QueryView searchParams={searchParams} parse={collectionParams}>
        {({ page, group }) => <CollectionList language={language} filter={{ sectionId: section.id }} basePath={path} page={page} group={group} emptyMessage={t("collection.emptySection")} />}
      </QueryView>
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

