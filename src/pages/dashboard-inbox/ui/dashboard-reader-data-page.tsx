"use client";

import { useTranslation } from "react-i18next";
import { NoAccessScreen, useCurrentActor } from "@/features/current-actor";
import { ReaderDataView } from "@/features/reader-data";
import { PageHeader } from "@/shared/components/common/page-header";

/** /dashboard/readers/data (T-LEGAL-02): the owner only (spec 09 §2.9). */
export function DashboardReaderDataPage() {
  const { t } = useTranslation();
  const { data: actor } = useCurrentActor();
  if (!actor) return null;
  if (!actor.isOwner) return <NoAccessScreen />;
  return (
    <div className="flex w-full flex-col gap-5">
      <PageHeader title={t("readerData.title")} />
      <p className="text-muted-foreground">{t("readerData.intro")}</p>
      <ReaderDataView />
    </div>
  );
}
