"use client";

import { useSearchParams } from "next/navigation";
import { useTranslation } from "react-i18next";
import { Can, NoAccessScreen } from "@/features/current-actor";
import { LiveStartForm, useLivePrefill } from "@/features/live-coverage-editor";
import { PageHeader } from "@/shared/components/common/page-header";
import { Skeleton } from "@/shared/components/ui/skeleton";
import { useBannerPermission } from "./use-banner-permission";

/** /dashboard/live/new (`?fromArticle={id}&language=ar` prefills from the article): start live coverage. */
export function DashboardLiveNewPage() {
  const { t } = useTranslation();
  const params = useSearchParams();
  const fromArticle = params?.get("fromArticle") ?? null;
  const language = params?.get("language") === "en" ? "en" : "ar";
  const prefill = useLivePrefill(fromArticle, language);
  const canUseBanner = useBannerPermission();
  const waiting = Boolean(fromArticle) && prefill.isPending;
  return (
    <Can permission="live" fallback={<NoAccessScreen />}>
      <div className="flex w-full max-w-2xl flex-col gap-5">
        <PageHeader title={t("liveEditor.start.title")} back={{ href: "/dashboard/live", label: t("liveEditor.list.title") }} />
        {waiting ? <Skeleton className="h-96 w-full" /> : <LiveStartForm key={prefill.data?.articleId ?? "blank"} prefill={prefill.data ?? null} canUseBanner={canUseBanner} />}
      </div>
    </Can>
  );
}
