import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound, permanentRedirect, redirect } from "next/navigation";
import { ChevronDown, Rss } from "lucide-react";
import { loadPublicStoryFile, loadStoryFileArticles } from "@/server/composition/public-story-files";
import { PageAnalytics } from "@/shared/lib/page-analytics";
import { ArticleCardList } from "@/features/article-cards";
import { KeyQuestions, keyQuestionsJsonLd, storyFileJsonLd, StoryTimeline, WhereThingsStand } from "@/features/story-files-public";
import { JsonLd } from "@/features/taxonomy-pages";
import { collectionMetadata } from "@/shared/collection/collection-seo";
import { QueryView } from "@/shared/collection/query-view";
import { publicEnv } from "@/shared/config/env";
import type { Language } from "@/shared/config/languages";
import { createI18n } from "@/shared/i18n/create-i18n";
import { isBuildPlaceholder } from "@/shared/routing/build-placeholder";
import { languageOrNotFound, pageParam, type FileParams, type FileSearch } from "../model/params";

type Props = { params: FileParams; searchParams: FileSearch };
const ARTICLES_PER_PAGE = 10;

/** Live file or the right redirect: an old slug is permanent, a file not in this language goes to /files (§2.3). */
async function resolveFile(params: FileParams) {
  const { language: raw, slug } = await params;
  const language = languageOrNotFound(raw);
  if (isBuildPlaceholder(slug)) notFound();
  const result = await loadPublicStoryFile(slug, language);
  if (result.kind === "redirect") permanentRedirect(result.to);
  if (result.kind === "not_in_language") redirect(`/${language}/files`);
  if (result.kind === "missing") notFound();
  return { language, file: result.file };
}

/** /{language}/files/{slug} (spec 05 §8, F-R06): where things stand, key questions, timeline, all articles. */
export function StoryFilePage(props: Props) {
  return (
    <main className="site-read flex min-h-dvh flex-col gap-6 py-8">
      <StoryFileContent {...props} />
    </main>
  );
}

async function StoryFileContent({ params, searchParams }: Props) {
  const { language, file } = await resolveFile(params);
  const { t } = createI18n(language);
  const path = `/${language}/files/${file.slug}`;
  const faq = keyQuestionsJsonLd(file.questions);

  return (
    <>
      <JsonLd data={storyFileJsonLd({ siteUrl: publicEnv.NEXT_PUBLIC_SITE_URL, language, file, breadcrumbs: [{ name: t("collection.home"), path: `/${language}` }, { name: t("site.storyFiles.title"), path: `/${language}/files` }, { name: file.name, path }] })} />
      {faq ? <JsonLd data={faq} /> : null}
      <PageAnalytics params={{ content_id: `f_${file.id}`, content_type: "story_file", story_file: file.slug }} />
      <header className="flex flex-col gap-3">
        <Link href={`/${language}/files`} className="inline-flex min-h-11 w-fit items-center text-sm font-semibold text-primary">{t("site.storyFiles.title")}</Link>
        <h1 className="font-display text-3xl font-bold leading-tight sm:text-4xl">{file.name}</h1>
        {file.image ? (
          <figure className="flex flex-col gap-1">
            <Image
              src={file.image.url}
              width={file.image.width}
              height={file.image.height}
              alt={(language === "ar" ? file.image.altAr : file.image.altEn) ?? ""}
              sizes="(min-width: 768px) 720px, 100vw"
              priority
              className="aspect-video w-full rounded-lg object-cover"
              style={file.image.dominantColor ? { backgroundColor: file.image.dominantColor } : undefined}
            />
            {file.image.credit ? <figcaption className="text-xs text-muted-foreground">{file.image.credit}</figcaption> : null}
          </figure>
        ) : null}
        <p className="flex flex-wrap items-center gap-3 text-sm text-muted-foreground">
          <span>{t("site.storyFiles.updates", { count: file.updates.count })}</span>
          <a href={`${path}/feed.xml`} className="inline-flex min-h-11 items-center gap-1 text-primary"><Rss className="size-4" aria-hidden />{t("site.storyFiles.feed")}</a>
        </p>
      </header>
      {file.status === "closed" ? <p className="rounded-lg bg-muted p-3 text-sm font-semibold" role="note">{t("site.storyFiles.closedNotice")}</p> : null}
      <WhereThingsStand file={file} language={language} labels={{ title: t("site.storyFiles.where"), lastUpdated: t("site.storyFiles.lastUpdated") }} />
      <KeyQuestions questions={file.questions} language={language} labels={{ title: t("site.storyFiles.keyQuestions"), source: t("site.storyFiles.source") }} />
      <StoryTimeline entries={file.timeline} language={language} labels={{ title: t("site.storyFiles.timeline"), key: t("site.storyFiles.key"), source: t("site.storyFiles.timelineSource") }} />
      <QueryView searchParams={searchParams} parse={articlesPage}>
        {(page) => <FileArticles language={language} fileId={file.id} path={path} page={page} />}
      </QueryView>
    </>
  );
}

const articlesPage = (search: Record<string, string | string[] | undefined>) => pageParam(search, "page");

/** "Everything in this file": the first 10 × `page` articles, newest first, with "Load more". */
async function FileArticles({ language, fileId, path, page }: { language: Language; fileId: string; path: string; page: number }) {
  const articles = await loadStoryFileArticles(language, fileId, ARTICLES_PER_PAGE * page);
  if (articles.items.length === 0) return null;
  const { t } = createI18n(language);
  return (
    <section className="flex flex-col gap-2" aria-labelledby="file-articles">
      <h2 id="file-articles" className="text-xl font-bold">{t("site.storyFiles.everything")}</h2>
      <ArticleCardList cards={articles.items} labels={{ minRead: (count) => t("article.minRead", { count }), sponsoredBy: t("article.sponsoredBy") }} />
      {articles.items.length < articles.meta.total && page < 20 ? (
        <Link href={`${path}?page=${page + 1}`} scroll={false} className="inline-flex min-h-11 items-center gap-2 self-center rounded-full border border-border px-6 font-semibold hover:border-primary">
          <ChevronDown className="size-4" aria-hidden />
          {t("site.storyFiles.loadMoreArticles")}
        </Link>
      ) : null}
    </section>
  );
}

const cut = (text: string, max = 160) => (text.length <= max ? text : `${text.slice(0, max - 1).trimEnd()}…`);

export async function generateStoryFileMetadata({ params, searchParams }: Props): Promise<Metadata> {
  const { language, file } = await resolveFile(params);
  const page = pageParam(await searchParams, "page");
  const other: Language = language === "ar" ? "en" : "ar";
  const base = collectionMetadata({
    language,
    title: file.name,
    description: cut(file.description ?? file.where),
    path: `/${language}/files/${file.slug}`,
    otherLanguagePath: file.listedInOtherLanguage ? `/${other}/files/${file.slug}` : null,
    indexable: page === 1,
  });
  return {
    ...base,
    openGraph: { ...base.openGraph, ...(file.image ? { images: [{ url: file.image.url, width: file.image.width, height: file.image.height }] } : {}) },
    alternates: { ...base.alternates, types: { "application/rss+xml": `/${language}/files/${file.slug}/feed.xml` } },
  };
}
