"use client";

import { useParams } from "next/navigation";
import { useTranslation } from "react-i18next";
import { Can, NoAccessScreen } from "@/features/current-actor";
import { TagMergeForm, TagsSkeleton, useTag } from "@/features/tags";
import { TagsPageHeader } from "./tags-page-header";

export function DashboardTagMergePage() {
  const { t } = useTranslation();
  const id = useParams<{ id: string }>()?.id ?? "";
  const { data: tag, isPending, isError } = useTag(id);
  return (
    <Can permission="taxonomy" fallback={<NoAccessScreen />}>
      <div className="mx-auto flex w-full max-w-3xl flex-col gap-6">
        <TagsPageHeader title={t("taxonomy.tags.merge.title")} back={{ href: "/dashboard/tags", label: t("taxonomy.tags.backToList") }} />
        {isPending ? <TagsSkeleton /> : null}
        {isError ? <p className="rounded-lg border border-border bg-card p-6">{t("taxonomy.tags.merge.notAllowed")}</p> : null}
        {tag ? <TagMergeForm tag={tag} /> : null}
      </div>
    </Can>
  );
}
