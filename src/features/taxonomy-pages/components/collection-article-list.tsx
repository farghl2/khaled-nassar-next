import Image from "next/image";
import Link from "next/link";
import type { Language } from "@/shared/config/languages";
import { localeOf } from "@/shared/config/languages";
import { createI18n } from "@/shared/i18n/create-i18n";

/** A card's image as the public lists load it: CDN url, size (to reserve space) and alt text. */
export type CollectionArticleImage = { url: string; width: number; height: number; alt: string | null; dominantColor: string | null };

/** The fields this list needs from spec 03's PublishedArticleCard; the About page's picks come without an image. */
export type CollectionArticle = {
  id: string;
  slug: string;
  title: string;
  type: string;
  publishedAt: Date;
  readingMinutes?: number;
  image?: CollectionArticleImage | null;
};

const TYPE_KEYS = ["news", "breaking", "analysis", "opinion", "interview", "report", "explainer", "investigation"] as const;
type TypeKey = (typeof TYPE_KEYS)[number];
const isTypeKey = (value: string): value is TypeKey => (TYPE_KEYS as readonly string[]).includes(value);

/**
 * Article rows as the prototype's "a-row": type, headline and date beside a square thumbnail. One column on
 * phones, two on wider screens. Each row has an id so "Load more" can jump to it.
 * `narrow`: inside a 680 px reading column (the About page), one column.
 */
export function CollectionArticleList({ language, articles, narrow = false }: { language: Language; articles: CollectionArticle[]; narrow?: boolean }) {
  const { t } = createI18n(language);
  const date = new Intl.DateTimeFormat(localeOf(language), { day: "numeric", month: "long", year: "numeric", timeZone: "Asia/Kuwait" });
  return (
    <ol className={narrow ? "grid" : "grid gap-x-8 sm:grid-cols-2"}>
      {articles.map((article, index) => (
        <li key={article.id} id={`item-${index + 1}`} className="scroll-mt-24 border-b border-border">
          <Link href={`/${language}/articles/${article.slug}`} className="group grid grid-cols-[minmax(0,1fr)_96px] items-start gap-3 py-4">
            <span className="flex min-w-0 flex-col gap-1">
              <span className="text-xs font-semibold text-accent-strong">{isTypeKey(article.type) ? t(`collection.types.${article.type}`) : article.type}</span>
              <h2 className="font-display text-base leading-snug font-bold group-hover:text-primary sm:text-lg">{article.title}</h2>
              <span className="text-xs text-muted-foreground">
                <time dateTime={article.publishedAt.toISOString()}>{date.format(article.publishedAt)}</time>
                {article.readingMinutes ? ` · ${t("article.minRead", { count: article.readingMinutes })}` : null}
              </span>
            </span>
            {article.image ? (
              <Image
                src={article.image.url}
                width={article.image.width}
                height={article.image.height}
                alt={article.image.alt ?? ""}
                sizes="96px"
                className="aspect-square w-24 rounded-[10px] object-cover"
                style={article.image.dominantColor ? { backgroundColor: article.image.dominantColor } : undefined}
              />
            ) : (
              <span aria-hidden className="aspect-square w-24 rounded-[10px] bg-muted" />
            )}
          </Link>
        </li>
      ))}
    </ol>
  );
}
