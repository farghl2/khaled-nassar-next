"use client";

import Link from "next/link";
import { parseAsStringLiteral, useQueryState } from "nuqs";
import { Radio } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Badge } from "@/shared/components/ui/badge";
import { Button } from "@/shared/components/ui/button";
import { Skeleton } from "@/shared/components/ui/skeleton";
import { useLiveList } from "../hooks/use-live";
import { liveDateTime } from "../lib/live-time";
import { ChoiceChips } from "./choice-chips";

const STATUSES = ["all", "live", "ended"] as const;

/** /dashboard/live: every coverage, newest start first, with its status and updates count (spec 06 §8.2). */
export function LiveList() {
  const { t, i18n } = useTranslation();
  const [status, setStatus] = useQueryState("status", parseAsStringLiteral(STATUSES).withDefault("all"));
  const { data, isPending, isError, refetch } = useLiveList({ page: 1, pageSize: 50, ...(status === "all" ? {} : { status }) });
  const dashboardLanguage = i18n.language === "en" ? "en" : "ar";

  let body;
  if (isPending) body = <Skeleton className="h-40 w-full" />;
  else if (isError)
    body = (
      <div className="flex flex-col items-start gap-2">
        <p className="text-sm text-destructive">{t("liveEditor.list.loadError")}</p>
        <Button type="button" variant="outline" className="min-h-11" onClick={() => void refetch()}>
          {t("liveEditor.list.retry")}
        </Button>
      </div>
    );
  else if (data.items.length === 0)
    body = (
      <div className="flex flex-col items-center gap-3 rounded-lg border border-dashed border-border p-8 text-center">
        <Radio className="size-8 text-muted-foreground" aria-hidden />
        <p className="text-muted-foreground">{t("liveEditor.list.empty")}</p>
        <Button asChild className="min-h-11">
          <Link href="/dashboard/live/new">{t("liveEditor.list.start")}</Link>
        </Button>
      </div>
    );
  else
    body = (
      <ul className="flex flex-col divide-y divide-border rounded-lg border border-border bg-card">
        {data.items.map((coverage) => (
          <li key={coverage.id}>
            <Link href={`/dashboard/live/${coverage.id}`} className="flex min-h-11 flex-col gap-1 px-4 py-3 hover:bg-muted/50 focus-visible:bg-muted/50">
              <span className="flex flex-wrap items-center gap-2">
                <Badge variant={coverage.status === "live" ? "destructive" : "secondary"}>{t(`live.status.${coverage.status}`)}</Badge>
                <span className="text-xs text-muted-foreground">{t(`liveEditor.languages.${coverage.language}`)}</span>
              </span>
              <span lang={coverage.language} dir={coverage.language === "ar" ? "rtl" : "ltr"} className="font-semibold">
                {coverage.title}
              </span>
              <span className="text-xs text-muted-foreground">
                {t("liveEditor.list.meta", { count: coverage.updatesCount, started: liveDateTime(coverage.startedAt, dashboardLanguage) })}
              </span>
            </Link>
          </li>
        ))}
      </ul>
    );

  return (
    <div className="flex flex-col gap-4">
      <ChoiceChips id="live-status" label={t("liveEditor.list.filter")} options={STATUSES.map((value) => ({ value, label: t(`liveEditor.list.statuses.${value}`) }))} value={status} onChange={(value) => void setStatus(value)} />
      {body}
    </div>
  );
}
