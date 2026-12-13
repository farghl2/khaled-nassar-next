import Link from "next/link";
import { CalendarX } from "lucide-react";
import { createI18n } from "@/shared/i18n/create-i18n";
import type { BriefArchiveEntry, BriefLanguage } from "../types/brief-reader.types";
import { BriefArchiveList } from "./brief-archive-list";

/** A day with no public brief answers 404 with the archive in the page (F-R05 B2). */
export function BriefDayMissing({ language, entries }: { language: BriefLanguage; entries: readonly BriefArchiveEntry[] }) {
  const { t } = createI18n(language);
  return (
    <div className="flex flex-col gap-5">
      <header className="flex flex-col items-start gap-2">
        <CalendarX className="size-8 text-muted-foreground" aria-hidden />
        <h1 className="font-display text-2xl font-bold sm:text-3xl">{t("brief.missingDay.title")}</h1>
        <p className="text-muted-foreground">{entries.length > 0 ? t("brief.missingDay.text") : t("brief.empty.title")}</p>
      </header>
      {entries.length > 0 ? <BriefArchiveList entries={entries} language={language} t={t} /> : null}
      <Link href={`/${language}/brief`} className="inline-flex min-h-11 w-fit items-center font-semibold text-primary">
        {t("brief.title")}
      </Link>
    </div>
  );
}
