"use client";

import Link from "next/link";
import { BookOpen, Plus, Star } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Button } from "@/shared/components/ui/button";
import { Skeleton } from "@/shared/components/ui/skeleton";
import { Switch } from "@/shared/components/ui/switch";
import type { WorkDto } from "@/shared/contracts/works.contract";
import { useReorderWorks, useWorkFlags, useWorks } from "../hooks/use-works";
import { SortableRows } from "./sortable-rows";

const titleOf = (work: WorkDto) => work.title[work.bookLanguage] || work.title.ar || work.title.en;

/** The works list (A-WORK-01): manual order, "Shown" and "Featured" switches that save at once, edit links. */
export function WorksList() {
  const { t } = useTranslation();
  const { data: works, isPending } = useWorks();
  const flags = useWorkFlags();
  const reorder = useReorderWorks();

  return (
    <div className="flex flex-col gap-4">
      <Button asChild className="min-h-11 self-start">
        <Link href="/dashboard/works/new">
          <Plus className="size-4" aria-hidden />
          {t("worksAdmin.works.add")}
        </Link>
      </Button>
      {isPending ? (
        <Skeleton className="h-48 w-full rounded-xl" aria-busy="true" />
      ) : !works || works.length === 0 ? (
        <div className="flex flex-col items-center gap-3 rounded-xl border border-dashed border-border bg-card p-10 text-center">
          <BookOpen className="size-10 text-muted-foreground" aria-hidden />
          <p className="max-w-sm text-muted-foreground">{t("worksAdmin.works.empty")}</p>
        </div>
      ) : (
        <SortableRows items={works} canMove label={titleOf} onReorder={(next) => reorder.mutate(next)}>
          {(work) => (
            <div className="flex flex-wrap items-center gap-3">
              <span aria-hidden className="h-12 w-8 shrink-0 rounded-sm bg-cover bg-center" style={work.cover ? { backgroundImage: `url(${work.cover.url})` } : { background: `hsl(${work.coverHue} 45% 38%)` }} />
              <Link href={`/dashboard/works/${work.id}/edit`} className="flex min-h-11 min-w-0 flex-1 flex-col justify-center">
                <span className="truncate font-semibold" dir="auto">
                  {titleOf(work)}
                </span>
                <span className="text-xs text-muted-foreground">
                  {work.year} · {work.kinds.map((kind) => t(`works.kinds.${kind}`)).join(" · ")}
                  {work.linkedReviews > 0 ? ` · ${t("worksAdmin.works.reviewsCount", { count: work.linkedReviews })}` : ""}
                </span>
              </Link>
              <label className="flex min-h-11 items-center gap-2 text-sm">
                <Switch checked={work.isVisible} onCheckedChange={(isVisible) => flags.mutate({ id: work.id, flags: { isVisible } })} aria-label={t("worksAdmin.works.shown", { name: titleOf(work) })} />
                <span className="hidden sm:inline">{t("worksAdmin.works.shownShort")}</span>
              </label>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="size-11"
                aria-pressed={work.isFeatured}
                aria-label={t("worksAdmin.works.featured", { name: titleOf(work) })}
                onClick={() => flags.mutate({ id: work.id, flags: { isFeatured: !work.isFeatured } })}
              >
                <Star className={work.isFeatured ? "size-4 fill-current text-primary" : "size-4"} aria-hidden />
              </Button>
            </div>
          )}
        </SortableRows>
      )}
    </div>
  );
}
