"use client";

import { useTranslation } from "react-i18next";
import { Can, NoAccessScreen } from "@/features/current-actor";
import { InboxTabs, MessagesView } from "@/features/inbox";
import { PageHeader } from "@/shared/components/common/page-header";

/** /dashboard/inbox/messages (A-INBOX-01, spec 09 §8). */
export function DashboardMessagesPage() {
  const { t } = useTranslation();
  return (
    <Can permission="messages" fallback={<NoAccessScreen />}>
      <div className="flex w-full flex-col gap-5">
        <PageHeader title={t("inbox.title")} />
        <InboxTabs active="messages" />
        <MessagesView />
      </div>
    </Can>
  );
}
