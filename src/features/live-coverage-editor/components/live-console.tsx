"use client";

import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Badge } from "@/shared/components/ui/badge";
import { Button } from "@/shared/components/ui/button";
import { Skeleton } from "@/shared/components/ui/skeleton";
import type { LiveUpdateDto } from "@/shared/contracts/live.contract";
import { useLiveCoverage } from "../hooks/use-live";
import { liveService } from "../services/live.service";
import type { LiveEditorSlots } from "../types/live-editor.types";
import { EndCoverageCard } from "./end-coverage-card";
import { LiveComposer } from "./live-composer";
import { LiveSummaryCard } from "./live-summary-card";
import { LiveUpdateRow } from "./live-update-row";

/**
 * The coverage console (F-J10, spec 06 §8.2), phone-first in one column: composer, pinned summary, updates
 * newest first, End coverage. An ended coverage is read-only.
 */
export function LiveConsole({ id, slots }: { id: string; slots: LiveEditorSlots }) {
  const { t } = useTranslation();
  const { data, isPending, isError, refetch } = useLiveCoverage(id);
  const [older, setOlder] = useState<{ updates: LiveUpdateDto[]; hasOlder: boolean } | null>(null);
  const [loadingOlder, setLoadingOlder] = useState(false);

  if (isPending) return <Skeleton className="h-96 w-full" />;
  if (isError)
    return (
      <div className="flex flex-col items-start gap-2">
        <p className="text-sm text-destructive">{t("liveEditor.console.loadError")}</p>
        <Button type="button" variant="outline" className="min-h-11" onClick={() => void refetch()}>
          {t("liveEditor.list.retry")}
        </Button>
      </div>
    );

  const live = data.status === "live";
  const latestIds = new Set(data.updates.map((update) => update.id));
  const updates = [...data.updates, ...(older?.updates ?? []).filter((update) => !latestIds.has(update.id))];
  const hasOlder = older ? older.hasOlder : data.hasOlder;

  const loadOlder = async () => {
    const last = updates.at(-1);
    if (!last) return;
    setLoadingOlder(true);
    try {
      const page = await liveService.get(id, last.id);
      setOlder({ updates: [...(older?.updates ?? []), ...page.updates], hasOlder: page.hasOlder });
    } finally {
      setLoadingOlder(false);
    }
  };

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center gap-2">
        <Badge variant={live ? "destructive" : "secondary"}>{t(`live.status.${data.status}`)}</Badge>
        <h2 lang={data.language} dir={data.language === "ar" ? "rtl" : "ltr"} className="text-lg font-bold">
          {data.title}
        </h2>
        {slots.renderPublicLink?.(data.href)}
      </div>
      {live ? <LiveComposer coverageId={id} uploadImage={slots.uploadImage} /> : <p className="rounded-md bg-muted p-3 text-sm">{t("liveEditor.console.ended")}</p>}
      <LiveSummaryCard coverage={data} />
      <section aria-labelledby="live-updates-title" className="rounded-lg border border-border bg-card px-4">
        <h2 id="live-updates-title" className="pt-3 text-base font-semibold">
          {t("liveEditor.console.updates", { count: updates.length })}
        </h2>
        {updates.length === 0 ? <p className="py-4 text-sm text-muted-foreground">{t("liveEditor.console.noUpdates")}</p> : null}
        <ul className="divide-y divide-border">
          {updates.map((update) => (
            <LiveUpdateRow key={update.id} coverageId={id} language={data.language} update={update} editable={live} />
          ))}
        </ul>
        {hasOlder ? (
          <Button type="button" variant="outline" className="my-3 min-h-11 w-full" disabled={loadingOlder} onClick={() => void loadOlder()}>
            {t("live.more")}
          </Button>
        ) : null}
      </section>
      {live ? <EndCoverageCard coverageId={id} canUseBanner={slots.canUseBanner} /> : null}
    </div>
  );
}
