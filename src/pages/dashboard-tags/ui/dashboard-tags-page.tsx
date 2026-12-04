"use client";

import Link from "next/link";
import { Plus } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Can, NoAccessScreen } from "@/features/current-actor";
import { TagsView } from "@/features/tags";
import { Button } from "@/shared/components/ui/button";
import { TagsPageHeader } from "./tags-page-header";

export function DashboardTagsPage() {
  const { t } = useTranslation();
  return (
    <Can permission="taxonomy" fallback={<NoAccessScreen />}>
      <div className="mx-auto flex w-full max-w-4xl flex-col gap-6">
        <TagsPageHeader
          title={t("taxonomy.tags.title")}
          subtitle={t("taxonomy.tags.subtitle")}
          actions={
            <Button asChild className="min-h-11 sm:min-h-8">
              <Link href="/dashboard/tags/new">
                <Plus className="size-4" aria-hidden />
                {t("taxonomy.tags.new")}
              </Link>
            </Button>
          }
        />
        <TagsView showMerge />
      </div>
    </Can>
  );
}
