"use client";

import { useTranslation } from "react-i18next";
import { Can, NoAccessScreen } from "@/features/current-actor";
import { BriefsView } from "@/features/daily-brief-editor";
import { PageHeader } from "@/shared/components/common/page-header";

/** /dashboard/brief: the daily briefs (spec 06 §8.2). */
export function DashboardBriefsPage() {
  const { t } = useTranslation();
  return (
    <Can permission="brief" fallback={<NoAccessScreen />}>
      <div className="flex w-full flex-col gap-5">
        <PageHeader title={t("briefEditor.list.title")} />
        <BriefsView />
      </div>
    </Can>
  );
}
