import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { isBuildPlaceholder } from "@/shared/routing/build-placeholder";
import { ArticleView, articleJsonLd, articleMetadata } from "@/features/article-reader";
import { LatestInFile, PartOfStrip } from "@/features/story-files-public";
import { publicEnv } from "@/shared/config/env";
import { isLanguage } from "@/shared/config/languages";
import { createI18n } from "@/shared/i18n/create-i18n";
import { articleContentId, kuwaitDateOf } from "@/shared/lib/reader-events";
import { PageAnalytics } from "@/shared/lib/page-analytics";
import { loadArticleStoryFileContext, loadPublishedArticle } from "./article-data";
import { RelatedArticles } from "./related-articles";

type Params = { language: string; slug: string };
export async function generateArticleMetadata({ params }: { params: Promise<Params> }): Promise<Metadata> {
  const { language, slug } = await params;
  const view = isLanguage(language) && !isBuildPlaceholder(slug) ? await loadPublishedArticle(language, slug) : null;
  return view ? articleMetadata(view) : {};
}

async function ArticleContent({ language, slug }: Params) {
  const view = isLanguage(language) && !isBuildPlaceholder(slug) ? await loadPublishedArticle(language, slug) : null;
  if (!view) notFound();
  const url = new URL(`/${language}/articles/${slug}`, publicEnv.NEXT_PUBLIC_SITE_URL).toString();
  const { t } = createI18n(view.language);
  // Story files listed in this language (spec 05 R-ART-06); none when the article is in no listed file.
  const files = view.storyFileIds.length ? await loadArticleStoryFileContext(view.articleId, view.storyFileIds, view.language) : null;
  const isPartOf = (files?.isPartOf ?? []).map((file) => ({ name: file.name, url: new URL(`/${view.language}/files/${file.slug}`, publicEnv.NEXT_PUBLIC_SITE_URL).toString() }));
  const firstFile = files?.isPartOf[0];
  const jsonLd = JSON.stringify(articleJsonLd(view, url, t("site.name"), isPartOf)).replace(/</g, "\\u003c");
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd }} />
      <PageAnalytics
        params={{
          content_id: articleContentId(view.articleId),
          content_type: view.type,
          section: view.section.slug,
          ...(firstFile ? { story_file: firstFile.slug } : {}),
          publish_date: kuwaitDateOf(view.publishedAt),
          has_translation: String(view.otherLanguage !== null),
        }}
      />
      <ArticleView
        view={view}
        url={url}
        partOf={files ? <PartOfStrip context={files} language={view.language} label={t("site.storyFiles.partOf")} /> : null}
        afterBody={files ? <LatestInFile context={files} language={view.language} labels={{ title: t("site.storyFiles.latestInFile"), open: t("site.storyFiles.openFile") }} /> : null}
        related={<RelatedArticles language={view.language} articleId={view.articleId} />}
      />
    </>
  );
}

/** The public article page (F-R01). Cached per URL after the first visit; proxy.ts answers 301, 404 and 410 first. */
export async function ArticlePage({ params }: { params: Promise<Params> }) {
  return (
    <main>
      <ArticleContent {...await params} />
    </main>
  );
}
