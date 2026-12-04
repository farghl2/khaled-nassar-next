"use client";

import Link from "next/link";
import { GitMerge, Pencil } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Button } from "@/shared/components/ui/button";
import type { TagAdminDto } from "@/shared/contracts/tags.contract";
import { TagKindBadge } from "./tag-kind-badge";

/** One row per tag; one bordered list as in the prototype; the row wraps on phones. Actions are 44 px with tooltips. */
export function TagsTable({ tags, showMerge }: { tags: TagAdminDto[]; showMerge: boolean }) {
  const { t, i18n } = useTranslation();
  return (
    <ul className="divide-y divide-border overflow-hidden rounded-xl border border-border bg-card">
      {tags.map((tag) => {
        const primary = i18n.language === "en" ? tag.nameEn : tag.nameAr;
        const secondary = i18n.language === "en" ? tag.nameAr : tag.nameEn;
        return (
          <li key={tag.id} className="flex flex-wrap items-center gap-3 px-4 py-3 hover:bg-muted/50">
            <div className="min-w-0 flex-1">
              <p className="font-semibold">
                {primary} <span className="font-normal text-muted-foreground">· {secondary}</span>
              </p>
              <p className="ltr truncate text-xs text-muted-foreground" dir="ltr">/tags/{tag.slug}</p>
            </div>
            <TagKindBadge kind={tag.kind} />
            <span className="text-xs text-muted-foreground">{t("taxonomy.tags.count", { count: tag.articleCount.total })}</span>
            <div className="flex items-center gap-1">
              {showMerge ? (
                <Button asChild variant="ghost" size="icon" className="size-11" title={t("taxonomy.tags.merge.action")}>
                  <Link href={`/dashboard/tags/${tag.id}/merge`} aria-label={`${t("taxonomy.tags.merge.action")}: ${primary}`}>
                    <GitMerge className="size-4" aria-hidden />
                  </Link>
                </Button>
              ) : null}
              <Button asChild variant="ghost" size="icon" className="size-11" title={t("taxonomy.tags.edit")}>
                <Link href={`/dashboard/tags/${tag.id}/edit`} aria-label={`${t("taxonomy.tags.edit")}: ${primary}`}>
                  <Pencil className="size-4" aria-hidden />
                </Link>
              </Button>
            </div>
          </li>
        );
      })}
    </ul>
  );
}
