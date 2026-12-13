import type { TFunction } from "i18next";
import { SPEAKABLE_CLASS } from "../lib/brief-json-ld";
import type { BriefLanguage, PublicBriefItemView } from "../types/brief-reader.types";
import { BriefItemLink } from "./brief-item-link";

interface BriefItemSectionProps {
  item: PublicBriefItemView;
  total: number;
  language: BriefLanguage;
  briefDate: string;
  t: TFunction;
}

/**
 * One brief item as the prototype draws it: "1 / 4", What happened (the item's heading), Why it matters,
 * My take when there is one, and "Keep reading" while the linked article is published here (T-AI-03).
 */
export function BriefItemSection({ item, total, language, briefDate, t }: BriefItemSectionProps) {
  const headingId = `brief-item-${item.position}`;
  return (
    <section aria-labelledby={headingId} className="flex flex-col gap-3 rounded-xl border border-border bg-card p-4 sm:p-5">
      <span className="text-xs font-bold text-primary">{t("brief.itemOf", { position: item.position, total })}</span>
      <div className="flex flex-col gap-1">
        <span className="text-sm font-bold text-primary">{t("brief.whatHappened")}</span>
        <h2 id={headingId} className={`${SPEAKABLE_CLASS} font-display text-lg leading-snug font-bold`}>
          {item.whatHappened}
        </h2>
      </div>
      <div className="flex flex-col gap-1">
        <h3 className="text-sm font-bold">{t("brief.whyItMatters")}</h3>
        <p className="leading-relaxed">{item.whyItMatters}</p>
      </div>
      {item.myTake ? (
        <div className="flex flex-col gap-1 rounded-lg border-s-4 border-accent bg-accent-soft px-4 py-3">
          <h3 className="text-sm font-bold text-accent-strong">{t("brief.myTake")}</h3>
          <p className="leading-relaxed">{item.myTake}</p>
        </div>
      ) : null}
      {item.article ? <BriefItemLink href={`/${language}/articles/${item.article.slug}`} label={t("brief.continueReading")} briefDate={briefDate} position={item.position} /> : null}
    </section>
  );
}
