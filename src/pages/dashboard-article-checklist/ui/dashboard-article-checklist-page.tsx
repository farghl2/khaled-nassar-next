"use client";

import { useTranslation } from "react-i18next";
import { PageHeader } from "@/shared/components/common/page-header";
import { NoAccessScreen, useCurrentActor } from "@/features/current-actor";
import { ChecklistSettings } from "@/features/article-editor";

export function DashboardArticleChecklistPage() {
  const { t } = useTranslation();
  const { data: actor } = useCurrentActor();
  if (!actor) return null;
  if (!actor.isOwner) return <NoAccessScreen />;
  return (
    <div className="flex w-full flex-col gap-5">
        <PageHeader title={t("checklist.title")} back={{ href: "/dashboard/articles", label: t("articles.title") }} />
      <ChecklistSettings />
    </div>
  );
}
