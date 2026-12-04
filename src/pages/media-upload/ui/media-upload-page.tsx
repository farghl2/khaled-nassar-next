"use client";

import { useTranslation } from "react-i18next";
import { Can, NoAccessScreen } from "@/features/current-actor";
import { MediaUploadView } from "@/features/media-library";
import { PageHeader } from "@/shared/components/common/page-header";

export function MediaUploadPage() {
  const { t } = useTranslation();

  return (
    <Can permission="media" fallback={<NoAccessScreen />}>
      <PageHeader
        title={t("media.uploadTitle")}
        back={{ href: "/dashboard/media", label: t("media.backToLibrary") }}
      />
      <MediaUploadView />
    </Can>
  );
}
