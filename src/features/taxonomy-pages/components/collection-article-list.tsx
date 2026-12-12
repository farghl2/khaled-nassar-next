import Link from "next/link";
import type { Language } from "@/shared/config/languages";
import { localeOf } from "@/shared/config/languages";
import { createI18n } from "@/shared/i18n/create-i18n";

/** The fields this list needs from spec 03's PublishedArticleCard. */
export type CollectionArticle = { id: string; slug: string; title: string; type: string; publishedAt: Date };

const TYPE_KEYS = ["news", "breaking", "analysis", "opinion", "interview", "report", "explainer", "investigation"] as const;
type TypeKey = (typeof TYPE_KEYS)[number];
const isTypeKey = (value: string): value is TypeKey => (TYPE_KEYS as readonly string[]).includes(value);

/**
 * Article cards, one column on phones and three on desktop. A stand-in for spec 03's public ArticleCard,
 * which replaces it when the articles branch is merged. Each card has an id so "Load more" can jump to it.
 */
/** `narrow`: inside a 680 px reading column (the About page), at most two cards a row. */
export function CollectionArticleList({ language, articles, narrow = false }: { language: Language; articles: CollectionArticle[]; narrow?: boolean }) {
  const { t } = createI18n(language);
  const date = new Intl.DateTimeFormat(localeOf(language), { day: "numeric", month: "long", year: "numeric", timeZone: "Asia/Kuwait" });
  return (
    <ol className={narrow ? "grid gap-4 sm:grid-cols-2" : "grid gap-4 sm:grid-cols-2 lg:grid-cols-3"}>
      {articles.map((article, index) => (
        <li key={article.id} id={`item-${index + 1}`} className="scroll-mt-24">
          <Link href={`/${language}/articles/${article.slug}`} className="flex h-full flex-col gap-2 rounded-lg border border-border bg-card p-4 hover:border-primary">
            <span className="text-xs font-semibold text-accent-strong">{isTypeKey(article.type) ? t(`collection.types.${article.type}`) : article.type}</span>
            <h2 className="font-display text-lg font-bold leading-snug">{article.title}</h2>
            <time dateTime={article.publishedAt.toISOString()} className="mt-auto text-xs text-muted-foreground">{date.format(article.publishedAt)}</time>
          </Link>
        </li>
      ))}
    </ol>
  );
}
