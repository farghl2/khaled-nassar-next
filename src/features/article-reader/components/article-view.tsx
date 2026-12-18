import type { ReactNode } from "react";
import Link from "next/link";
import { createI18n } from "@/shared/i18n/create-i18n";
import type { Language } from "@/shared/config/languages";
import { ARTICLE_TYPE_LABELS } from "@/shared/vocabulary/article-types";
import type { PublishedArticleView } from "@/shared/contracts/public-articles.contract";
import { articleContentId } from "@/shared/lib/reader-events";
import { formatDate, formatDateTime } from "../lib/format";
import { ArticleBody } from "./article-body";
import { ArticleFigure } from "./article-figure";
import { ArticleReadTracker } from "./article-read-tracker";
import { ShareBar } from "./share-bar";

/**
 * The article page (F-R01, T-AI-03), server-rendered: label, headline, byline and times, "What happened"
 * right after the headline, the image, the body, "How we know", tags, corrections. Answer first.
 */
/**
 * `partOf` sits under the headline and `afterBody` before related articles: spec 05's story file pieces, passed in by the page.
 * `preview`: a preview link's page, which counts no view and sends no reading events (spec 11).
 */
export function ArticleView({ view, url, related, partOf, afterBody, preview = false }: { view: PublishedArticleView; url: string; related?: ReactNode; partOf?: ReactNode; afterBody?: ReactNode; preview?: boolean }) {
  const language = view.language as Language;
  const other: Language = language === "ar" ? "en" : "ar";
  const { t } = createI18n(language);
  return (
    <div className="site-wrap grid gap-8 pt-6 pb-28 lg:grid-cols-[56px_minmax(0,720px)] lg:justify-center lg:pb-12">
      <aside className="order-last lg:order-first"><ShareBar url={url} title={view.title} labels={{ share: t("article.share"), copy: t("article.copy"), copied: t("article.copied"), whatsapp: t("article.whatsapp") }} contentId={articleContentId(view.articleId)} /></aside>
      <article className="flex min-w-0 flex-col gap-6">
        <header className="flex flex-col gap-3">
          {view.isSponsored && view.sponsorName ? <p className="text-sm font-semibold text-accent-strong">{t("article.sponsoredBy")} {view.sponsorName}</p> : null}
          {/* R-LANG-01: the switch opens the translation, or says the article is only in this language. */}
          {view.otherLanguage ? (
            <Link href={`/${other}/articles/${view.slug}`} hrefLang={other} lang={other} className="inline-flex min-h-11 w-fit items-center text-sm font-semibold text-primary">
              {t(`article.switchTo.${other}`)}
            </Link>
          ) : (
            <p className="text-sm text-muted-foreground">
              {t(language === "ar" ? "article.onlyAr" : "article.onlyEn")} ·{" "}
              <Link href={`/${other}`} hrefLang={other} lang={other} className="font-semibold text-primary">{t(`article.switchTo.${other}`)}</Link>
            </p>
          )}
          <p className="flex flex-wrap items-center gap-2 text-sm">
            <span className={view.type === "opinion" ? "rounded-full bg-accent-soft px-2.5 py-0.5 font-bold text-accent-strong" : "font-bold text-primary"}>{ARTICLE_TYPE_LABELS[view.type][language]}</span>
            <span className="text-muted-foreground">{view.section.name}</span>
          </p>
          <h1 className="font-display text-3xl leading-tight font-bold sm:text-4xl">{view.title}</h1>
          {view.subheadline ? <p className="text-lg text-muted-foreground">{view.subheadline}</p> : null}
          {partOf}
          <p className="text-sm text-muted-foreground">
            {view.authors.map((author) => author.name).join("، ")}
            {" · "}<span>{t("article.published")} <time dateTime={view.publishedAt}>{formatDateTime(view.publishedAt, language)}</time></span>
            {view.updatedAt ? <>{" · "}<span>{t("article.updated")} <time dateTime={view.updatedAt}>{formatDateTime(view.updatedAt, language)}</time></span></> : null}
            {" · "}{t("article.minRead", { count: view.readingMinutes })}
          </p>
        </header>
        {view.whatHappened.length ? (
          <section id="what-happened" className="rounded-lg border-s-4 border-primary bg-primary-soft p-4">
            <h2 className="mb-2 font-display text-lg font-bold">{t("article.what")}</h2>
            <ul className="flex list-disc flex-col gap-1.5 ps-5 text-lg">{view.whatHappened.map((point, i) => <li key={i}>{point}</li>)}</ul>
          </section>
        ) : null}
        {view.featuredImage ? <ArticleFigure image={view.featuredImage} priority /> : null}
        <div id="article-body">
          <ArticleBody blocks={view.body} images={view.images} labels={{ why: t("article.why"), take: t("article.take"), video: t("article.videoLink") }} />
        </div>
        {preview ? null : <ArticleReadTracker articleId={view.articleId} language={language} bodyId="article-body" />}
        {view.sources.length ? (
          <section className="flex flex-col gap-2 rounded-lg border border-border p-4">
            <h2 className="font-display text-lg font-bold">{t("article.how")}</h2>
            <ol className="flex list-decimal flex-col gap-1 ps-5">{view.sources.map((source, i) => <li key={i}>{source.url ? <a href={source.url} rel="noopener" target="_blank" className="text-primary underline underline-offset-4">{source.description}</a> : source.description}</li>)}</ol>
          </section>
        ) : null}
        {view.tags.length ? (
          <nav aria-label={t("article.tags")}><ul className="flex flex-wrap gap-2">{view.tags.map((tag) => <li key={tag.id}><Link href={`/${language}/tags/${tag.slug}`} className="inline-flex min-h-11 items-center rounded-full bg-muted px-3 text-sm">#{tag.name}</Link></li>)}</ul></nav>
        ) : null}
        {view.corrections.map((correction, i) => (
          <section key={i} className="rounded-lg border border-warning bg-warning-soft p-4">
            <h2 className="font-bold">{t("article.correction")} · <time dateTime={correction.correctedAt}>{formatDate(correction.correctedAt, language)}</time></h2>
            <p>{correction.description}</p>
          </section>
        ))}
        {afterBody}
        {related}
      </article>
    </div>
  );
}
