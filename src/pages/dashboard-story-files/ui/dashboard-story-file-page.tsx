"use client";

import { useParams } from "next/navigation";
import { useTranslation } from "react-i18next";
import { Can, NoAccessScreen, useCurrentActor } from "@/features/current-actor";
import { fileName, StoryFileDetails, useStoryFile } from "@/features/story-files-admin";
import { PageHeader } from "@/shared/components/common/page-header";
import { renderImagePicker } from "./slots";

export function DashboardStoryFilePage() {
  const { t, i18n } = useTranslation();
  const id = useParams<{ id: string }>()?.id ?? "";
  const { data: actor } = useCurrentActor();
  const { data: file } = useStoryFile(id);
  const canDelete = Boolean(actor && (actor.isOwner || actor.permissions.includes("delete")));
  return (
    <Can permission="files" fallback={<NoAccessScreen />}>
      <div className="flex w-full flex-col gap-5">
        <PageHeader title={(file && fileName(file, i18n.language)) || t("storyFiles.title")} back={{ href: "/dashboard/files", label: t("storyFiles.backToList") }} />
        <StoryFileDetails id={id} canDelete={canDelete} renderImagePicker={renderImagePicker} />
      </div>
    </Can>
  );
}
