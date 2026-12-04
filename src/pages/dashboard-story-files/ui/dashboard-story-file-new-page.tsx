"use client";

import { useTranslation } from "react-i18next";
import { Can, NoAccessScreen } from "@/features/current-actor";
import { StoryFileNewForm } from "@/features/story-files-admin";
import { PageHeader } from "@/shared/components/common/page-header";
import { renderImagePicker } from "./slots";

export function DashboardStoryFileNewPage() {
  const { t } = useTranslation();
  return (
    <Can permission="files" fallback={<NoAccessScreen />}>
      <div className="flex w-full flex-col gap-5">
        <PageHeader title={t("storyFiles.new")} back={{ href: "/dashboard/files", label: t("storyFiles.backToList") }} />
        <StoryFileNewForm renderImagePicker={renderImagePicker} />
      </div>
    </Can>
  );
}
