"use client";

import Link from "next/link";
import { Radio } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Can, NoAccessScreen } from "@/features/current-actor";
import { LiveList } from "@/features/live-coverage-editor";
import { PageHeader } from "@/shared/components/common/page-header";
import { Button } from "@/shared/components/ui/button";

/** /dashboard/live: every live coverage, and "Start live coverage" (spec 06 §8.2). */
export function DashboardLivePage() {
  const { t } = useTranslation();
  const start = (
    <Button asChild variant="destructive" className="min-h-11">
      <Link href="/dashboard/live/new">
        <Radio className="size-4" aria-hidden />
        {t("liveEditor.list.start")}
      </Link>
    </Button>
  );
  return (
    <Can permission="live" fallback={<NoAccessScreen />}>
      <div className="flex w-full flex-col gap-5">
        <PageHeader title={t("liveEditor.list.title")} actions={start} />
        <LiveList />
      </div>
    </Can>
  );
}
