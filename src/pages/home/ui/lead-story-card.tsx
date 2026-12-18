import Image from "next/image";
import Link from "next/link";
import type { ListedArticle } from "@/server/composition/public-collections";
import { localeOf, type Language } from "@/shared/config/languages";
import { createI18n } from "@/shared/i18n/create-i18n";

type Fallback = { slug: string; title: string };

/**
 * The home page's lead story (the prototype's "lead"): a wide image, the type, headline, subheadline,
 * date and reading time. The image is the page's largest paint, so it loads first. `fallback` covers
 * the moment the list hasn't caught up with a new pin yet: headline only.
 */
export function LeadStoryCard({ language, card, fallback }: { language: Language; card: ListedArticle | undefined; fallback: Fallback }) {
  const { t } = createI18n(language);
  const date = card ? new Intl.DateTimeFormat(localeOf(language), { day: "numeric", month: "long", year: "numeric", timeZone: "Asia/Kuwait" }).format(card.publishedAt) : null;
  return (
    <section aria-labelledby="home-lead">
      <Link href={`/${language}/articles/${card?.slug ?? fallback.slug}`} className="group flex flex-col gap-3">
        {card?.image ? (
          <Image
            src={card.image.url}
            width={card.image.width}
            height={card.image.height}
            alt={card.image.alt ?? ""}
            sizes="(min-width: 1152px) 1120px, 100vw"
            priority
            className="aspect-[21/9] w-full rounded-xl object-cover"
            style={card.image.dominantColor ? { backgroundColor: card.image.dominantColor } : undefined}
          />
        ) : null}
        <span id="home-lead" className="text-xs font-semibold text-accent-strong">
          {t("home.lead")}
        </span>
        <span className="font-display text-2xl leading-snug font-bold group-hover:text-primary sm:text-3xl">{card?.title ?? fallback.title}</span>
        {card?.subheadline ? <span className="text-base text-muted-foreground">{card.subheadline}</span> : null}
        {card && date ? (
          <span className="text-sm text-muted-foreground">
            <time dateTime={card.publishedAt.toISOString()}>{date}</time> · {t("article.minRead", { count: card.readingMinutes })}
          </span>
        ) : null}
      </Link>
    </section>
  );
}
