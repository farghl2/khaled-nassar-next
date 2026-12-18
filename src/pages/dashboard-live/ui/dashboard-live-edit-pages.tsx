"use client";

import { useParams } from "next/navigation";
import { useTranslation } from "react-i18next";
import { Can, NoAccessScreen } from "@/features/current-actor";
import { LiveSummaryForm, LiveUpdateForm } from "@/features/live-coverage-editor";
import { PageHeader } from "@/shared/components/common/page-header";

/** /dashboard/live/[id]/edit: title and pinned summary (Rule 2: a page, not a dialog). */
export function DashboardLiveEditPage() {
  const { t } = useTranslation();
  const id = useParams<{ id: string }>()?.id ?? "";
  return (
    <Can permission="live" fallback={<NoAccessScreen />}>
      <div className="mx-auto flex w-full max-w-2xl flex-col gap-5">
        <PageHeader title={t("liveEditor.summary.formTitle")} back={{ href: `/dashboard/live/${id}`, label: t("liveEditor.console.title") }} />
        <LiveSummaryForm id={id} />
      </div>
    </Can>
  );
}

/** /dashboard/live/[id]/updates/[updateId]/edit: one update. */
export function DashboardLiveUpdateEditPage() {
  const { t } = useTranslation();
  const params = useParams<{ id: string; updateId: string }>();
  const id = params?.id ?? "";
  return (
    <Can permission="live" fallback={<NoAccessScreen />}>
      <div className="mx-auto flex w-full max-w-2xl flex-col gap-5">
        <PageHeader title={t("liveEditor.update.formTitle")} back={{ href: `/dashboard/live/${id}`, label: t("liveEditor.console.title") }} />
        <LiveUpdateForm id={id} updateId={params?.updateId ?? ""} />
      </div>
    </Can>
  );
}
