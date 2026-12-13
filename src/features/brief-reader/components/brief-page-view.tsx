import Link from "next/link";
import { Clock, Sunrise } from "lucide-react";
import { createI18n } from "@/shared/i18n/create-i18n";
import { clockTime, formatBriefDay } from "../lib/brief-format";
import type { BriefArchiveEntry, BriefLanguage, PublicBriefPageView } from "../types/brief-reader.types";
import { BriefArchiveList } from "./brief-archive-list";
import { BriefItemSection } from "./brief-item-section";
import { WhatsAppCta } from "./whatsapp-cta";

/** How many earlier briefs "Previous briefs" lists under a brief (spec 06 §8.3). */
const PREVIOUS_COUNT = 4;

interface BriefPageViewProps {
  brief: PublicBriefPageView;
  language: BriefLanguage;
  /** Today's page while today's brief isn't out: the usual time ("07:00") for "comes out at 7:00". */
  comesOutAt: string | null;
  whatsappChannel: string | null;
  /** The newest public briefs; the one shown here is left out. */
  recent: readonly BriefArchiveEntry[];
}

/**
 * A brief as the prototype shows it (R-BRIEF-01): "الموجز · 2 ديسمبر 2026", the title, the promise line,
 * the items, the WhatsApp call to action and the previous briefs. Server-rendered: readable without JavaScript.
 */
export function BriefPageView({ brief, language, comesOutAt, whatsappChannel, recent }: BriefPageViewProps) {
  const { t } = createI18n(language);
  const day = formatBriefDay(brief.briefDate, language);
  const previous = recent.filter((entry) => entry.briefDate !== brief.briefDate).slice(0, PREVIOUS_COUNT);
  const time = comesOutAt ? clockTime(comesOutAt) : null;

  return (
    <article className="flex flex-col gap-5">
      <header className="flex flex-col gap-2">
        <span className="inline-flex items-center gap-1.5 text-xs font-bold text-primary">
          <Sunrise className="size-4" aria-hidden />
          {t("brief.label")} · <time dateTime={brief.briefDate}>{day}</time>
        </span>
        <h1 className="font-display text-3xl leading-tight font-bold sm:text-4xl">{brief.isToday ? t("brief.title") : t("brief.dayTitle", { date: day })}</h1>
        <p className="text-muted-foreground">{t("brief.intro")}</p>
        {time ? (
          <p role="note" className="flex items-center gap-2 rounded-lg bg-muted px-4 py-3 text-sm font-semibold">
            <Clock className="size-4 shrink-0" aria-hidden />
            {t("brief.notOutYet", { time: `${time.clock} ${t(`brief.period.${time.period}`)}` })}
          </p>
        ) : null}
      </header>
      {brief.items.map((item) => (
        <BriefItemSection key={item.position} item={item} total={brief.items.length} language={language} briefDate={brief.briefDate} t={t} />
      ))}
      <WhatsAppCta channel={whatsappChannel} t={t} />
      {previous.length > 0 ? (
        <section aria-labelledby="brief-previous" className="flex flex-col gap-3">
          <h2 id="brief-previous" className="text-lg font-bold">
            {t("brief.previous")}
          </h2>
          <BriefArchiveList entries={previous} language={language} t={t} />
          <Link href={`/${language}/brief/archive`} className="inline-flex min-h-11 w-fit items-center font-semibold text-primary">
            {t("brief.allBriefs")}
          </Link>
        </section>
      ) : null}
    </article>
  );
}
