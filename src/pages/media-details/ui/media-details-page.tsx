"use client";

import { use } from "react";
import { Images } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Can, NoAccessScreen, useCurrentActor } from "@/features/current-actor";
import { MediaDetailView } from "@/features/media-library";
import { PageHeader } from "@/shared/components/common/page-header";

export function MediaDetailsPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const { t } = useTranslation();
  const { data: actor } = useCurrentActor();
  const canDelete = Boolean(actor?.isOwner || actor?.permissions.includes("delete"));

  return (
    <Can permission="media" fallback={<NoAccessScreen />}>
      <PageHeader icon={Images} title={t("media.detailsTitle")} back={{ href: "/dashboard/media", label: t("media.backToLibrary") }} />
      <MediaDetailView mediaId={id} canDelete={canDelete} />
    </Can>
  );
}
