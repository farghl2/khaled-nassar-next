"use client";

import { useState } from "react";
import { History } from "lucide-react";
import { useTranslation } from "react-i18next";
import { FormCard } from "@/shared/components/common/form-fields";
import { Badge } from "@/shared/components/ui/badge";
import { Button } from "@/shared/components/ui/button";
import { Skeleton } from "@/shared/components/ui/skeleton";
import { useBreakingHistory } from "../hooks/use-breaking";
import { kuwaitTime } from "../lib/breaking-time";

const PAGE_SIZE = 20;

/** Every banner, newest first, with its language, times and who started it (spec 06 §8.2). */
export function BreakingHistoryList() {
  const { t, i18n } = useTranslation();
  const [pageSize, setPageSize] = useState(PAGE_SIZE);
  const { data, isPending, isError } = useBreakingHistory({ page: 1, pageSize });
  const dashboardLanguage = i18n.language === "en" ? "en" : "ar";

  let body;
  if (isPending) body = <Skeleton className="h-40 w-full sm:col-span-2" />;
  else if (isError) body = <p className="text-sm text-destructive sm:col-span-2">{t("breaking.screen.loadError")}</p>;
  else if (data.items.length === 0) body = <p className="text-sm text-muted-foreground sm:col-span-2">{t("breaking.history.empty")}</p>;
  else
    body = (
      <div className="flex flex-col gap-3 sm:col-span-2">
        <ul className="flex flex-col divide-y divide-border rounded-lg border border-border">
          {data.items.map((alert) => (
            <li key={alert.id} className="flex flex-col gap-1 px-3 py-2.5">
              <span className="flex flex-wrap items-center gap-2">
                <Badge variant={alert.isActive ? "destructive" : "secondary"}>{alert.isActive ? t("breaking.history.active") : t("breaking.history.ended")}</Badge>
                <span className="text-xs text-muted-foreground">{t(`breaking.languages.${alert.language}`)}</span>
              </span>
              <span lang={alert.language} dir={alert.language === "ar" ? "rtl" : "ltr"} className="font-semibold">
                {alert.headline ?? t("breaking.screen.noHeadline")}
              </span>
              <span className="text-xs text-muted-foreground">
                {t("breaking.history.times", { from: kuwaitTime(alert.startsAt, dashboardLanguage), to: kuwaitTime(alert.endsAt, dashboardLanguage) })}
                {" · "}
                {alert.createdBy ? alert.createdBy.name : t("breaking.history.system")}
              </span>
            </li>
          ))}
        </ul>
        {data.meta.total > data.items.length ? (
          <Button type="button" variant="outline" className="min-h-11 w-fit" onClick={() => setPageSize((size) => Math.min(size + PAGE_SIZE, 50))} disabled={pageSize >= 50}>
            {t("breaking.history.more")}
          </Button>
        ) : null}
      </div>
    );

  return (
    <section aria-label={t("breaking.history.title")}>
      <FormCard title={t("breaking.history.title")} icon={<History className="size-4 text-primary" aria-hidden />}>
        {body}
      </FormCard>
    </section>
  );
}
