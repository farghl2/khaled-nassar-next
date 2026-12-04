"use client";

import { RotateCw } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Button } from "@/shared/components/ui/button";
import { Skeleton } from "@/shared/components/ui/skeleton";
import { apiErrorOf } from "@/shared/lib/api-error";
import { useStoryFile } from "../hooks/use-story-files";
import type { StoryFileSlots } from "../lib/story-file-slots";
import { ArticlesCard } from "./articles-card";
import { DangerCard } from "./danger-card";
import { DetailsCard } from "./details-card";
import { QuestionsCard } from "./questions-card";
import { SlugCard } from "./slug-card";
import { RefreshFailedBanner, StatusCard } from "./status-card";
import { TimelineCard } from "./timeline-card";

/** A story file's page in the dashboard (spec 05 §8 `story-file-details`), with its loading, missing and error states. */
export function StoryFileDetails({ id, canDelete, renderImagePicker }: { id: string; canDelete: boolean } & Pick<StoryFileSlots, "renderImagePicker">) {
  const { t } = useTranslation();
  const { data: file, isPending, isError, error, refetch } = useStoryFile(id);

  if (isPending)
    return (
      <div className="flex flex-col gap-4" aria-busy="true">
        <Skeleton className="h-40 w-full rounded-xl" />
        <Skeleton className="h-64 w-full rounded-xl" />
      </div>
    );
  if (isError)
    return (
      <div className="flex flex-col items-start gap-3 rounded-lg border border-border bg-card p-6">
        <p>{apiErrorOf(error).code === "STORY_FILE_NOT_FOUND" ? t("storyFiles.errors.STORY_FILE_NOT_FOUND") : t("storyFiles.list.loadError")}</p>
        {apiErrorOf(error).code === "STORY_FILE_NOT_FOUND" ? null : (
          <Button variant="outline" className="min-h-11" onClick={() => void refetch()}>
            <RotateCw className="size-4" aria-hidden />
            {t("storyFiles.retry")}
          </Button>
        )}
      </div>
    );

  return (
    <div className="flex flex-col gap-5">
      {file.refreshFailed ? <RefreshFailedBanner fileId={file.id} /> : null}
      <StatusCard file={file} />
      <DetailsCard key={file.id} file={file} renderImagePicker={renderImagePicker} />
      <SlugCard key={`slug-${file.slug ?? ""}`} file={file} />
      <QuestionsCard file={file} />
      <TimelineCard file={file} />
      <ArticlesCard file={file} />
      {canDelete && file.can.delete ? <DangerCard fileId={file.id} /> : null}
    </div>
  );
}
