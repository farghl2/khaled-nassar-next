import { CollectionArticleList, CollectionEmpty, LoadMoreLink, TypeFilterChips, type CollectionArticle } from "@/features/taxonomy-pages";
import type { TypeGroup } from "@/shared/collection/collection-params";
import type { Language } from "@/shared/config/languages";
import { createI18n } from "@/shared/i18n/create-i18n";

interface CollectionBodyProps {
  language: Language;
  basePath: string;
  page: number;
  group: TypeGroup;
  articles: CollectionArticle[];
  total: number;
  /** Type groups with articles; null hides the type filter (the opinion page has none). */
  available: readonly TypeGroup[] | null;
  emptyMessage: string;
}

/** Filter chips, cards, "Load more" and the empty states shared by the section, tag and opinion pages. */
export function CollectionBody({ language, basePath, page, group, articles, total, available, emptyMessage }: CollectionBodyProps) {
  const { t } = createI18n(language);
  return (
    <>
      {available ? <TypeFilterChips language={language} basePath={basePath} current={group} available={available} /> : null}
      {articles.length === 0 ? (
        group === "all" ? (
          <CollectionEmpty message={emptyMessage} action={{ href: `/${language}`, label: t("collection.backHome") }} />
        ) : (
          <CollectionEmpty message={t("collection.emptyType")} action={{ href: basePath, label: t("collection.showAll") }} />
        )
      ) : (
        <CollectionArticleList language={language} articles={articles} />
      )}
      <LoadMoreLink language={language} basePath={basePath} page={page} group={group} shown={articles.length} total={total} />
    </>
  );
}
