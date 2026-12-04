"use client";

import Link from "next/link";
import { Plus } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Can, NoAccessScreen } from "@/features/current-actor";
import { StoryFilesView } from "@/features/story-files-admin";
import { PageHeader } from "@/shared/components/common/page-header";
import { Button } from "@/shared/components/ui/button";

export function DashboardStoryFilesPage() {
  const { t } = useTranslation();
  return (
    <Can permission="files" fallback={<NoAccessScreen />}>
      <div className="flex w-full flex-col gap-5">
        <PageHeader
          title={t("storyFiles.title")}
          actions={
            <Button asChild className="min-h-11 sm:min-h-8">
              <Link href="/dashboard/files/new"><Plus className="size-4" aria-hidden />{t("storyFiles.new")}</Link>
            </Button>
          }
        />
        <StoryFilesView canCreate />
      </div>
    </Can>
  );
}
