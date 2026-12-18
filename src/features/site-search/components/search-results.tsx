import Image from "next/image";
import Link from "next/link";
import { ChevronDown } from "lucide-react";
import { localeOf, type Language } from "@/shared/config/languages";
import { createI18n } from "@/shared/i18n/create-i18n";
import { ARTICLE_TYPES } from "@/shared/vocabulary/article-types";
import { markedRuns } from "../lib/search-params";
import type { SearchHitView } from "../types";

type ArticleType = (typeof ARTICLE_TYPES)[number];
const isArticleType = (value: string | null): value is ArticleType => (ARTICLE_TYPES as readonly string[]).includes(value ?? "");

/** Result rows as the prototype's: type label, title with the matched words marked, date, thumbnail with its size reserved. */
export function SearchResults({ language, hits, startAt = 1 }: { language: Language; hits: readonly SearchHitView[]; startAt?: number }) {
  const { t } = createI18n(language);
  const date = new Intl.DateTimeFormat(localeOf(language), { day: "numeric", month: "long", year: "numeric", timeZone: "Asia/Kuwait" });
  return (
    <ol className="grid">
      {hits.map((hit, index) => {
        const label = hit.kind === "story_file" ? t("search.kinds.story_file") : isArticleType(hit.articleType) ? t(`collection.types.${hit.articleType}`) : null;
        return (
          <li key={hit.path} id={`result-${startAt + index}`} className="scroll-mt-24 border-b border-border">
            <Link href={hit.path} className="group grid grid-cols-[minmax(0,1fr)_96px] items-start gap-3 py-4">
              <span className="flex min-w-0 flex-col gap-1">
                {label || hit.sectionName ? (
                  <span className="text-xs font-semibold text-accent-strong">{[label, hit.sectionName].filter(Boolean).join(" · ")}</span>
                ) : null}
                <h2 className="font-display text-base leading-snug font-bold group-hover:text-primary sm:text-lg">
                  {markedRuns(hit.title, hit.highlights).map((run, at) =>
                    run.marked ? (
                      <mark key={at} className="rounded-sm bg-primary-soft text-inherit">
                        {run.text}
                      </mark>
                    ) : (
                      <span key={at}>{run.text}</span>
                    ),
                  )}
                </h2>
                {hit.summary ? <p className="line-clamp-2 text-sm text-muted-foreground">{hit.summary}</p> : null}
                <span className="text-xs text-muted-foreground">
                  <time dateTime={hit.publishedAt}>{date.format(new Date(hit.publishedAt))}</time>
                </span>
              </span>
              {hit.image ? (
                <Image src={hit.image.url} width={hit.image.width} height={hit.image.height} alt={hit.image.alt ?? ""} sizes="96px" className="aspect-square w-24 rounded-[10px] object-cover" />
              ) : (
                <span aria-hidden className="aspect-square w-24 rounded-[10px] bg-muted" />
              )}
            </Link>
          </li>
        );
      })}
    </ol>
  );
}

/** "Load more" is a link to the next page (works without JavaScript); it jumps to the first new row. */
export function SearchLoadMore({ href, label }: { href: string; label: string }) {
  return (
    <Link href={href} scroll={false} className="inline-flex min-h-11 items-center gap-2 self-center rounded-lg border px-5 text-sm font-semibold hover:bg-muted">
      <ChevronDown className="size-4" aria-hidden />
      {label}
    </Link>
  );
}
