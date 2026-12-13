"use client";

import { useTranslation } from "react-i18next";
import { BreakingScreen } from "@/features/breaking-controls";
import { Can, NoAccessScreen } from "@/features/current-actor";
import { PageHeader } from "@/shared/components/common/page-header";

/** /dashboard/breaking: the breaking banner per language and its history (spec 06 §8.2). */
export function DashboardBreakingPage() {
  const { t } = useTranslation();
  return (
    <Can permission="breaking" fallback={<NoAccessScreen />}>
      <div className="flex w-full flex-col gap-5">
        <PageHeader title={t("breaking.screen.title")} />
        <BreakingScreen />
      </div>
    </Can>
  );
}
