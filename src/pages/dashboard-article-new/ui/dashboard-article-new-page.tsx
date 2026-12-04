"use client";

import { useTranslation } from "react-i18next";
import { PageHeader } from "@/shared/components/common/page-header";
import { Can, NoAccessScreen, useCurrentActor } from "@/features/current-actor";
import { NewArticleForm } from "@/features/articles-list";

export function DashboardArticleNewPage() {
  const { t } = useTranslation();
  const { data: actor } = useCurrentActor();
  const canBreaking = Boolean(actor?.isOwner || actor?.permissions.includes("breaking"));
  return (
    <Can permission="draft" fallback={<NoAccessScreen />}>
      <div className="flex w-full flex-col gap-5">
        <PageHeader title={t("articles.newTitle")} back={{ href: "/dashboard/articles", label: t("articles.title") }} />
        <NewArticleForm canBreaking={canBreaking} />
      </div>
    </Can>
  );
}
