"use client";

import { useTranslation } from "react-i18next";
import { Can, NoAccessScreen, useCurrentActor } from "@/features/current-actor";
import { InboxTabs, RequestsView } from "@/features/inbox";
import { PageHeader } from "@/shared/components/common/page-header";

/** /dashboard/inbox/requests (A-INBOX-01, spec 10 §8). */
export function DashboardRequestsPage() {
  const { t } = useTranslation();
  const { data: actor } = useCurrentActor();
  const messages = Boolean(actor && (actor.isOwner || actor.permissions.includes("messages")));
  return (
    <Can permission="requests" fallback={<NoAccessScreen />}>
      <div className="flex w-full flex-col gap-5">
        <PageHeader title={t("inbox.title")} />
        <InboxTabs active="requests" can={{ messages, requests: true }} />
        <RequestsView />
      </div>
    </Can>
  );
}
