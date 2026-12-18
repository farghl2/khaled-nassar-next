"use client";

import { useParams } from "next/navigation";
import { useTranslation } from "react-i18next";
import { Can, NoAccessScreen, useCurrentActor } from "@/features/current-actor";
import { MessageView } from "@/features/inbox";
import { PageHeader } from "@/shared/components/common/page-header";

/** /dashboard/inbox/messages/[id] (spec 09 §8). */
export function DashboardMessagePage() {
  const { t } = useTranslation();
  const id = useParams<{ id: string }>()?.id ?? "";
  const { data: actor } = useCurrentActor();
  return (
    <Can permission="messages" fallback={<NoAccessScreen />}>
      <div className="flex w-full flex-col gap-5">
        <PageHeader title={t("contactMessages.title")} back={{ href: "/dashboard/inbox/messages", label: t("inbox.tabs.messages") }} />
        <MessageView id={id} isOwner={Boolean(actor?.isOwner)} />
      </div>
    </Can>
  );
}
