import Link from "next/link";
import type { Language } from "@/shared/config/languages";
import { pageDate } from "../lib/dates";

export type CorrectionItem = { id: string; description: string; correctedAt: Date | string; articleTitle: string; articlePath: string };

/** The corrections log (R-PAGE-03): date, the article, what was corrected; newest first. */
export function CorrectionsList({ items, language, labels }: { items: readonly CorrectionItem[]; language: Language; labels: { empty: string } }) {
  if (items.length === 0) return <p className="rounded-lg border border-dashed border-border p-6 text-center text-muted-foreground">{labels.empty}</p>;
  return (
    <ol className="flex flex-col divide-y divide-border">
      {items.map((item, index) => (
        <li key={item.id} id={`item-${index + 1}`} className="flex flex-col gap-1 py-4">
          <time dateTime={new Date(item.correctedAt).toISOString()} className="text-sm text-muted-foreground">
            {pageDate(item.correctedAt, language)}
          </time>
          <Link href={item.articlePath} className="flex min-h-11 items-center font-semibold text-primary underline-offset-4 hover:underline">
            {item.articleTitle}
          </Link>
          <p>{item.description}</p>
        </li>
      ))}
    </ol>
  );
}
