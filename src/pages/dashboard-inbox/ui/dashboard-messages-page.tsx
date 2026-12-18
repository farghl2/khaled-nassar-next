"use client";

import { useTranslation } from "react-i18next";
import { Can, NoAccessScreen, useCurrentActor } from "@/features/current-actor";
import { InboxTabs, MessagesView } from "@/features/inbox";
import { PageHeader } from "@/shared/components/common/page-header";

/** /dashboard/inbox/messages (A-INBOX-01, spec 09 §8). */
export function DashboardMessagesPage() {
  const { t } = useTranslation();
  const { data: actor } = useCurrentActor();
  const can = (permission: string) => Boolean(actor && (actor.isOwner || actor.permissions.includes(permission)));
  return (
    <Can permission="messages" fallback={<NoAccessScreen />}>
      <div className="flex w-full flex-col gap-5">
        <PageHeader title={t("inbox.title")} />
        <InboxTabs active="messages" can={{ messages: true, requests: can("requests") }} />
        <MessagesView />
      </div>
    </Can>
  );
}
