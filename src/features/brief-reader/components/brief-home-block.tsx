import Link from "next/link";
import { ChevronLeft } from "lucide-react";
import { createI18n } from "@/shared/i18n/create-i18n";
import { formatBriefDay } from "../lib/brief-format";
import type { BriefLanguage, HomeBriefView } from "../types/brief-reader.types";

/**
 * The home page's brief block (R-HOME-01, spec 06 §2.15): today's brief, or the latest one labelled with
 * its date (F-R04), with its "What happened" lines and a link to the brief.
 */
export function BriefHomeBlock({ brief, language }: { brief: HomeBriefView; language: BriefLanguage }) {
  const { t } = createI18n(language);
  return (
    <section aria-labelledby="home-brief" className="flex flex-col gap-3 rounded-xl border border-border bg-card p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 id="home-brief" className="font-display text-xl font-bold">
          {brief.isToday ? t("brief.title") : t("brief.latestTitle")}
        </h2>
        <time dateTime={brief.briefDate} className="rounded-full bg-muted px-3 py-1 text-xs font-semibold">
          {formatBriefDay(brief.briefDate, language)}
        </time>
      </div>
      <ol className="flex list-decimal flex-col gap-2 ps-5">
        {brief.lines.map((line, index) => (
          <li key={index} className="leading-relaxed font-semibold">
            {line}
          </li>
        ))}
      </ol>
      <Link href={`/${language}/brief`} className="inline-flex min-h-11 w-fit items-center gap-1 rounded-full bg-primary px-5 font-semibold text-primary-foreground hover:opacity-90">
        {t("brief.readBrief")}
        <ChevronLeft className="size-4 ltr:rotate-180" aria-hidden />
      </Link>
    </section>
  );
}
