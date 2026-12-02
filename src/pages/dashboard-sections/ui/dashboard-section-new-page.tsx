"use client";

import { useTranslation } from "react-i18next";
import { Can, NoAccessScreen } from "@/features/current-actor";
import { SectionForm } from "@/features/sections";
import { SectionsPageHeader } from "./sections-page-header";

export function DashboardSectionNewPage() {
  const { t } = useTranslation();
  return (
    <Can permission="taxonomy" fallback={<NoAccessScreen />}>
      <main className="mx-auto flex min-h-dvh max-w-3xl flex-col gap-6 px-4 pt-10 pb-28 sm:pb-10">
        <SectionsPageHeader title={t("taxonomy.sections.new")} back={{ href: "/dashboard/sections", label: t("taxonomy.sections.backToList") }} />
        <SectionForm />
      </main>
    </Can>
  );
}
