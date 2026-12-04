"use client";

import { useTranslation } from "react-i18next";
import { Can, NoAccessScreen } from "@/features/current-actor";
import { SectionForm } from "@/features/sections";
import { SectionsPageHeader } from "./sections-page-header";

export function DashboardSectionNewPage() {
  const { t } = useTranslation();
  return (
    <Can permission="taxonomy" fallback={<NoAccessScreen />}>
      <div className="mx-auto flex w-full max-w-3xl flex-col gap-6">
        <SectionsPageHeader title={t("taxonomy.sections.new")} back={{ href: "/dashboard/sections", label: t("taxonomy.sections.backToList") }} />
        <SectionForm />
      </div>
    </Can>
  );
}
