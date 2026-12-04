"use client";

import { useParams } from "next/navigation";
import { useTranslation } from "react-i18next";
import { Can, NoAccessScreen } from "@/features/current-actor";
import { TimelineEventForm, useStoryFile } from "@/features/story-files-admin";
import { PageHeader } from "@/shared/components/common/page-header";
import { Skeleton } from "@/shared/components/ui/skeleton";

/** `/dashboard/files/[id]/events/new` and `/events/[eventId]`. */
export function DashboardTimelineEventPage() {
  const { t } = useTranslation();
  const params = useParams<{ id: string; eventId?: string }>();
  const id = params?.id ?? "";
  const eventId = params?.eventId;
  const { data: file, isPending } = useStoryFile(id);
  const entry = eventId ? file?.timeline.find((item) => item.id === eventId) : undefined;
  return (
    <Can permission="files" fallback={<NoAccessScreen />}>
      <div className="flex w-full flex-col gap-5">
        <PageHeader title={eventId ? t("storyFiles.event.editTitle") : t("storyFiles.event.newTitle")} back={{ href: `/dashboard/files/${id}`, label: t("storyFiles.backToFile") }} />
        {eventId && isPending ? <Skeleton className="h-64 w-full rounded-xl" /> : eventId && !entry ? <p>{t("storyFiles.errors.TIMELINE_EVENT_NOT_FOUND")}</p> : <TimelineEventForm fileId={id} entry={entry} />}
      </div>
    </Can>
  );
}
