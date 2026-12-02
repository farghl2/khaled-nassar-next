"use client";

import Link from "next/link";
import { GitMerge } from "lucide-react";
import { useParams } from "next/navigation";
import { useTranslation } from "react-i18next";
import { Can, NoAccessScreen } from "@/features/current-actor";
import { TagDeleteCard, TagForm, TagsSkeleton, useTag } from "@/features/tags";
import { Button } from "@/shared/components/ui/button";
import { TagsPageHeader } from "./tags-page-header";

export function DashboardTagEditPage() {
  const { t } = useTranslation();
  const id = useParams<{ id: string }>()?.id ?? "";
  const { data: tag, isPending, isError } = useTag(id);
  return (
    <Can permission="taxonomy" fallback={<NoAccessScreen />}>
      <main className="mx-auto flex min-h-dvh max-w-3xl flex-col gap-6 px-4 pt-10 pb-28 sm:pb-10">
        <TagsPageHeader
          title={t("taxonomy.tags.editTitle")}
          back={{ href: "/dashboard/tags", label: t("taxonomy.tags.backToList") }}
          actions={
            <Button asChild variant="outline" className="min-h-11 sm:min-h-8">
              <Link href={`/dashboard/tags/${id}/merge`}>
                <GitMerge className="size-4" aria-hidden />
                {t("taxonomy.tags.merge.action")}
              </Link>
            </Button>
          }
        />
        {isPending ? <TagsSkeleton /> : null}
        {isError ? <p className="rounded-lg border border-border bg-card p-6">{t("taxonomy.errors.tagNotFound")}</p> : null}
        {tag ? (
          <>
            <TagForm key={tag.updatedAt} tag={tag} />
            <TagDeleteCard tag={tag} />
          </>
        ) : null}
      </main>
    </Can>
  );
}
