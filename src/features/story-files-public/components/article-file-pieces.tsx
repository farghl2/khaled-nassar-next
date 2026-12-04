import Link from "next/link";
import { FolderOpen } from "lucide-react";
import type { Language } from "@/shared/config/languages";
import { siteDate } from "../lib/dates";

export type ArticleFileContext = {
  partOf: { id: string; slug: string; name: string };
  latest: { day: string; line: string; articleSlug: string | null; isKey: boolean }[];
};

/** "Part of:" under an article's headline (R-ART-06). */
export function PartOfStrip({ context, language, label }: { context: ArticleFileContext; language: Language; label: string }) {
  return (
    <p className="flex flex-wrap items-center gap-1.5 text-sm">
      <FolderOpen className="size-4 text-primary" aria-hidden />
      <span className="text-muted-foreground">{label}</span>
      <Link href={`/${language}/files/${context.partOf.slug}`} className="inline-flex min-h-11 items-center font-semibold text-primary">{context.partOf.name}</Link>
    </p>
  );
}

/** "Latest in this file" at the end of an article: up to 3 entries and a link to the file (R-ART-06). */
export function LatestInFile({ context, language, labels }: { context: ArticleFileContext; language: Language; labels: { title: string; open: string } }) {
  if (context.latest.length === 0) return null;
  return (
    <section className="flex flex-col gap-3 rounded-lg border border-border bg-card p-4" aria-labelledby="latest-in-file">
      <h2 id="latest-in-file" className="text-lg font-bold">{labels.title}</h2>
      <ol className="flex flex-col gap-2">
        {context.latest.map((entry, index) => (
          <li key={`${entry.day}-${index}`} className="flex flex-col">
            <time dateTime={entry.day} className="text-xs text-muted-foreground">{siteDate(entry.day, language)}</time>
            {entry.articleSlug ? (
              <Link href={`/${language}/articles/${entry.articleSlug}`} className="inline-flex min-h-11 items-center font-semibold hover:text-primary">{entry.line}</Link>
            ) : (
              <span>{entry.line}</span>
            )}
          </li>
        ))}
      </ol>
      <Link href={`/${language}/files/${context.partOf.slug}`} className="inline-flex min-h-11 items-center font-semibold text-primary">
        {labels.open} {context.partOf.name}
      </Link>
    </section>
  );
}
