"use client";

import { useParams } from "next/navigation";
import { useTranslation } from "react-i18next";
import { Can, NoAccessScreen } from "@/features/current-actor";
import { RequestView } from "@/features/inbox";
import { PageHeader } from "@/shared/components/common/page-header";

/** /dashboard/inbox/requests/[id] (spec 10 §8). */
export function DashboardRequestPage() {
  const { t } = useTranslation();
  const id = useParams<{ id: string }>()?.id ?? "";
  return (
    <Can permission="requests" fallback={<NoAccessScreen />}>
      <div className="flex w-full flex-col gap-5">
        <PageHeader title={t("proofreadingRequests.title")} back={{ href: "/dashboard/inbox/requests", label: t("inbox.tabs.requests") }} />
        <RequestView id={id} />
      </div>
    </Can>
  );
}
