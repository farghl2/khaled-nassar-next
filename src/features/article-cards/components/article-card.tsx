import Image from "next/image";
import Link from "next/link";
import type { Language } from "@/shared/config/languages";
import { ARTICLE_TYPE_LABELS } from "@/shared/vocabulary/article-types";
import type { PublishedArticleCard } from "@/shared/contracts/public-articles.contract";

type Labels = { minRead: (count: number) => string; sponsoredBy: string };

/**
 * One article in a list (spec 03 §8): type label ("Opinion" stands out), headline, first point,
 * image with reserved size, date and reading time. Server-rendered; used by related articles and
 * spec 04's section, tag and opinion pages.
 */
export function ArticleCard({ card, labels }: { card: PublishedArticleCard; labels: Labels }) {
  const language = card.language as Language;
  const date = new Intl.DateTimeFormat(language === "ar" ? "ar-KW-u-nu-latn" : "en-US", { dateStyle: "medium", timeZone: "Asia/Kuwait" }).format(new Date(card.publishedAt));
  return (
    <article className="grid grid-cols-[1fr_auto] gap-3 border-b border-border py-4">
      <div className="flex min-w-0 flex-col gap-1">
        {card.isSponsored && card.sponsorName ? <span className="text-xs font-semibold text-accent-strong">{labels.sponsoredBy} {card.sponsorName}</span> : null}
        <span className={card.type === "opinion" ? "w-fit rounded-full bg-accent-soft px-2 text-xs font-bold text-accent-strong" : "text-xs font-bold text-primary"}>{ARTICLE_TYPE_LABELS[card.type][language]}</span>
        <h3 className="text-lg leading-snug font-bold">
          <Link href={`/${language}/articles/${card.slug}`} className="hover:text-primary">{card.title}</Link>
        </h3>
        {card.firstPoint ? <p className="line-clamp-2 text-sm text-muted-foreground">{card.firstPoint}</p> : null}
        <p className="text-xs text-muted-foreground"><time dateTime={card.publishedAt}>{date}</time> · {labels.minRead(card.readingMinutes)}</p>
      </div>
      {card.featuredImage ? (
        <Image src={card.featuredImage.url} width={card.featuredImage.width} height={card.featuredImage.height} alt={card.featuredImage.alt ?? ""} sizes="120px" className="h-20 w-28 rounded-md object-cover" style={card.featuredImage.dominantColor ? { backgroundColor: card.featuredImage.dominantColor } : undefined} />
      ) : null}
    </article>
  );
}
