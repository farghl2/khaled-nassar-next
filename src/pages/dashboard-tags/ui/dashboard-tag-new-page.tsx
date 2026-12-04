"use client";

import { useTranslation } from "react-i18next";
import { Can, NoAccessScreen } from "@/features/current-actor";
import { TagForm } from "@/features/tags";
import { PageHeader } from "@/shared/components/common/page-header";

export function DashboardTagNewPage() {
  const { t } = useTranslation();
  return (
    <Can permission="taxonomy" fallback={<NoAccessScreen />}>
      <div className="flex w-full flex-col gap-5">
        <PageHeader title={t("taxonomy.tags.new")} back={{ href: "/dashboard/tags", label: t("taxonomy.tags.backToList") }} />
        <TagForm />
      </div>
    </Can>
  );
}
