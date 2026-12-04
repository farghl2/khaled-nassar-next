import type { Metadata } from "next";
import { Suspense } from "react";
import { notFound } from "next/navigation";
import { ArticleView, articleJsonLd, articleMetadata } from "@/features/article-reader";
import { publicEnv } from "@/shared/config/env";
import { isLanguage } from "@/shared/config/languages";
import { createI18n } from "@/shared/i18n/create-i18n";
import { loadPublishedArticle } from "./article-data";
import { RelatedArticles } from "./related-articles";

type Params = { language: string; slug: string };
export async function generateArticleMetadata({ params }: { params: Promise<Params> }): Promise<Metadata> {
  const { language, slug } = await params;
  const view = isLanguage(language) ? await loadPublishedArticle(language, slug) : null;
  return view ? articleMetadata(view) : {};
}

async function ArticleContent({ language, slug }: Params) {
  const view = isLanguage(language) ? await loadPublishedArticle(language, slug) : null;
  if (!view) notFound();
  const url = new URL(`/${language}/articles/${slug}`, publicEnv.NEXT_PUBLIC_SITE_URL).toString();
  const jsonLd = JSON.stringify(articleJsonLd(view, url, createI18n(view.language).t("site.name"))).replace(/</g, "\\u003c");
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd }} />
      <ArticleView view={view} url={url} related={<RelatedArticles language={view.language} articleId={view.articleId} />} />
    </>
  );
}

/** The public article page (F-R01). Cached per URL after the first visit; proxy.ts answers 301, 404 and 410 first. */
export function ArticlePage({ params }: { params: Promise<Params> }) {
  return (
    <main>
      <Suspense fallback={<div className="mx-auto h-dvh max-w-3xl animate-pulse px-4 py-8" aria-busy="true" />}>
        {params.then((value) => <ArticleContent {...value} />)}
      </Suspense>
    </main>
  );
}
