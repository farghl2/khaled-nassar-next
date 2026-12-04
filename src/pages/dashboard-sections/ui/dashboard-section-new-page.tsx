"use client";

import { useTranslation } from "react-i18next";
import { Can, NoAccessScreen } from "@/features/current-actor";
import { SectionForm } from "@/features/sections";
import { PageHeader } from "@/shared/components/common/page-header";

export function DashboardSectionNewPage() {
  const { t } = useTranslation();
  return (
    <Can permission="taxonomy" fallback={<NoAccessScreen />}>
      <div className="flex w-full flex-col gap-5">
        <PageHeader title={t("taxonomy.sections.new")} back={{ href: "/dashboard/sections", label: t("taxonomy.sections.backToList") }} />
        <SectionForm />
      </div>
    </Can>
  );
}
