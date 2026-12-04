"use client";

import { useTranslation } from "react-i18next";
import { Can, NoAccessScreen } from "@/features/current-actor";
import { TagForm } from "@/features/tags";
import { TagsPageHeader } from "./tags-page-header";

export function DashboardTagNewPage() {
  const { t } = useTranslation();
  return (
    <Can permission="taxonomy" fallback={<NoAccessScreen />}>
      <div className="mx-auto flex w-full max-w-3xl flex-col gap-6">
        <TagsPageHeader title={t("taxonomy.tags.new")} back={{ href: "/dashboard/tags", label: t("taxonomy.tags.backToList") }} />
        <TagForm />
      </div>
    </Can>
  );
}
