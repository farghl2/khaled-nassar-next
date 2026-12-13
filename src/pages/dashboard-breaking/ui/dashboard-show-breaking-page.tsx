"use client";

import { useTranslation } from "react-i18next";
import { ShowBreakingForm } from "@/features/breaking-controls";
import { Can, NoAccessScreen } from "@/features/current-actor";
import { PageHeader } from "@/shared/components/common/page-header";

/** /dashboard/breaking/new: show the banner for a published breaking article (spec 06 §8.2). */
export function DashboardShowBreakingPage() {
  const { t } = useTranslation();
  return (
    <Can permission="breaking" fallback={<NoAccessScreen />}>
      <div className="flex w-full max-w-2xl flex-col gap-5">
        <PageHeader title={t("breaking.form.title")} back={{ href: "/dashboard/breaking", label: t("breaking.screen.title") }} />
        <ShowBreakingForm />
      </div>
    </Can>
  );
}
