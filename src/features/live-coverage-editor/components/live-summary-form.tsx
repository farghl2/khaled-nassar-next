"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Pin } from "lucide-react";
import { useTranslation } from "react-i18next";
import { FormCard, TextField } from "@/shared/components/common/form-fields";
import { Button } from "@/shared/components/ui/button";
import { Skeleton } from "@/shared/components/ui/skeleton";
import type { LiveCoverageDto } from "@/shared/contracts/live.contract";
import { useLiveCoverage, useUpdateLive } from "../hooks/use-live";
import { LIVE_LIMITS } from "../lib/live-time";

/** /dashboard/live/[id]/edit: the title and pinned summary. An ended coverage goes back to the console. */
export function LiveSummaryForm({ id }: { id: string }) {
  const { data, isPending } = useLiveCoverage(id);
  if (isPending) return <Skeleton className="h-64 w-full" />;
  if (!data || data.status !== "live") return <BackToConsole id={id} />;
  return <SummaryFields coverage={data} />;
}

function BackToConsole({ id }: { id: string }) {
  const { t } = useTranslation();
  return (
    <div className="flex flex-col items-start gap-2">
      <p className="text-sm text-muted-foreground">{t("liveEditor.console.ended")}</p>
      <Button asChild variant="outline" className="min-h-11">
        <Link href={`/dashboard/live/${id}`}>{t("liveEditor.console.back")}</Link>
      </Button>
    </div>
  );
}

function SummaryFields({ coverage }: { coverage: LiveCoverageDto }) {
  const { t } = useTranslation();
  const router = useRouter();
  const save = useUpdateLive(coverage.id);
  const [title, setTitle] = useState(coverage.title);
  const [summary, setSummary] = useState(coverage.pinnedSummary);
  const [checked, setChecked] = useState(false);
  const errors = {
    title: title.trim().length < 5 ? t("liveEditor.start.titleTooShort") : undefined,
    summary: summary.trim().length < 10 ? t("liveEditor.start.summaryTooShort") : undefined,
  };

  const submit = () => {
    setChecked(true);
    if (errors.title || errors.summary) return;
    save.mutate({ title: title.trim(), pinnedSummary: summary.trim() }, { onSuccess: () => router.push(`/dashboard/live/${coverage.id}`) });
  };

  return (
    <FormCard title={t("liveEditor.summary.formTitle")} icon={<Pin className="size-4" aria-hidden />}>
      <div className="sm:col-span-2">
        <TextField id="live-edit-title" label={t("liveEditor.start.titleLabel")} value={title} onChange={(value) => setTitle(value.slice(0, LIVE_LIMITS.title))} error={checked ? errors.title : undefined} hint={`${title.length}/${LIVE_LIMITS.title}`} />
      </div>
      <div className="sm:col-span-2">
        <TextField id="live-edit-summary" multiline label={t("liveEditor.start.summaryLabel")} value={summary} onChange={(value) => setSummary(value.slice(0, LIVE_LIMITS.pinnedSummary))} error={checked ? errors.summary : undefined} hint={`${summary.length}/${LIVE_LIMITS.pinnedSummary}`} />
      </div>
      <div className="flex gap-2 sm:col-span-2">
        <Button type="button" className="min-h-11" disabled={save.isPending} onClick={submit}>
          {t("liveEditor.save")}
        </Button>
        <Button asChild variant="ghost" className="min-h-11">
          <Link href={`/dashboard/live/${coverage.id}`}>{t("liveEditor.cancel")}</Link>
        </Button>
      </div>
    </FormCard>
  );
}
