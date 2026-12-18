"use client";

import { useParams } from "next/navigation";
import { ExternalLink } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Can, NoAccessScreen, useCurrentActor } from "@/features/current-actor";
import { LiveConsole, type LiveEditorSlots } from "@/features/live-coverage-editor";
import { uploadPhoneImage } from "@/features/media-library";
import { PageHeader } from "@/shared/components/common/page-header";
import { Button } from "@/shared/components/ui/button";
import { useBannerPermission } from "./use-banner-permission";

const renderPublicLink: LiveEditorSlots["renderPublicLink"] = (href) => <PublicLink href={href} />;

function PublicLink({ href }: { href: string }) {
  const { t } = useTranslation();
  return (
    <Button asChild variant="ghost" className="min-h-11">
      <a href={href} target="_blank" rel="noreferrer">
        <ExternalLink className="size-4" aria-hidden />
        {t("liveEditor.console.openPublic")}
      </a>
    </Button>
  );
}

/** /dashboard/live/[id]: the coverage console; the page joins the media upload and the banner permission. */
export function DashboardLiveConsolePage() {
  const { t } = useTranslation();
  const id = useParams<{ id: string }>()?.id ?? "";
  const { data: actor } = useCurrentActor();
  const canUseBanner = useBannerPermission();
  const slots: LiveEditorSlots = { uploadImage: (file, name) => uploadPhoneImage(file, name, actor?.name ?? ""), canUseBanner, renderPublicLink };
  return (
    <Can permission="live" fallback={<NoAccessScreen />}>
      <div className="mx-auto flex w-full max-w-2xl flex-col gap-5">
        <PageHeader title={t("liveEditor.console.title")} back={{ href: "/dashboard/live", label: t("liveEditor.list.title") }} />
        <LiveConsole id={id} slots={slots} />
      </div>
    </Can>
  );
}
