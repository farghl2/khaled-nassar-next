import Link from "next/link";
import { ChevronLeft } from "lucide-react";
import type { TFunction } from "i18next";
import { briefPath, formatBriefDay } from "../lib/brief-format";
import type { BriefArchiveEntry, BriefLanguage } from "../types/brief-reader.types";

/** Briefs as rows, newest first: "الموجز · 2 ديسمبر 2026" and the number of items (R-BRIEF-02). */
export function BriefArchiveList({ entries, language, t }: { entries: readonly BriefArchiveEntry[]; language: BriefLanguage; t: TFunction }) {
  return (
    <ul className="flex flex-col divide-y divide-border overflow-hidden rounded-xl border border-border bg-card">
      {entries.map((entry) => (
        <li key={entry.briefDate}>
          <Link href={briefPath(language, entry.briefDate)} className="flex min-h-14 items-center justify-between gap-3 px-4 py-3 hover:bg-muted">
            <span className="flex flex-col">
              <span className="font-semibold">
                {t("brief.label")} · {formatBriefDay(entry.briefDate, language)}
              </span>
              <span className="text-sm text-muted-foreground">{t("brief.itemCount", { count: entry.itemCount })}</span>
            </span>
            <ChevronLeft className="size-4 shrink-0 text-muted-foreground ltr:rotate-180" aria-hidden />
          </Link>
        </li>
      ))}
    </ul>
  );
}
