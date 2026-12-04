"use client";

import Link from "next/link";
import { ArrowDown, ArrowUp, Pencil } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Button } from "@/shared/components/ui/button";
import type { SectionAdminDto } from "@/shared/contracts/sections.contract";

interface SectionRowProps {
  section: SectionAdminDto;
  isFirst: boolean;
  isLast: boolean;
  onMove: (direction: -1 | 1) => void;
  disabled: boolean;
}

/** One section: position, names, link, article counts, move and edit buttons of 44 px. */
export function SectionRow({ section, isFirst, isLast, onMove, disabled }: SectionRowProps) {
  const { t, i18n } = useTranslation();
  const primary = i18n.language === "en" ? section.nameEn : section.nameAr;
  const secondary = i18n.language === "en" ? section.nameAr : section.nameEn;

  return (
    <li className="flex flex-wrap items-center gap-3 rounded-lg border border-border bg-card p-3">
      <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-primary-soft text-sm font-bold text-primary">
        {section.menuPosition}
      </span>
      <div className="min-w-0 flex-1">
        <p className="font-semibold">
          {primary} <span className="font-normal text-muted-foreground">· {secondary}</span>
        </p>
        <p className="ltr truncate text-xs text-muted-foreground" dir="ltr">/sections/{section.slug}</p>
        <p className="text-xs text-muted-foreground">
          {t("taxonomy.sections.counts", { ar: section.articleCount.publishedAr, en: section.articleCount.publishedEn })}
        </p>
      </div>
      <div className="flex items-center gap-1">
        <Button type="button" variant="outline" size="icon" className="size-11" disabled={disabled || isFirst} onClick={() => onMove(-1)} aria-label={t("taxonomy.sections.moveUp")} title={t("taxonomy.sections.moveUp")}>
          <ArrowUp className="size-4" aria-hidden />
        </Button>
        <Button type="button" variant="outline" size="icon" className="size-11" disabled={disabled || isLast} onClick={() => onMove(1)} aria-label={t("taxonomy.sections.moveDown")} title={t("taxonomy.sections.moveDown")}>
          <ArrowDown className="size-4" aria-hidden />
        </Button>
        <Button asChild variant="ghost" size="icon" className="size-11" title={t("taxonomy.sections.edit")}>
          <Link href={`/dashboard/sections/${section.id}/edit`} aria-label={`${t("taxonomy.sections.edit")}: ${primary}`}>
            <Pencil className="size-4" aria-hidden />
          </Link>
        </Button>
      </div>
    </li>
  );
}
