"use client";

import Link from "next/link";
import { Images, Upload } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Can, NoAccessScreen } from "@/features/current-actor";
import { MediaLibraryView } from "@/features/media-library";
import { PageHeader } from "@/shared/components/common/page-header";
import { Button } from "@/shared/components/ui/button";

export function MediaLibraryPage() {
  const { t } = useTranslation();

  return (
    <Can permission="media" fallback={<NoAccessScreen />}>
      <PageHeader
        icon={Images}
        title={t("media.title")}
        description={t("media.subtitle")}
        actions={
          <Button asChild>
            <Link href="/dashboard/media/new">
              <Upload className="size-4" aria-hidden />
              {t("media.actions.upload")}
            </Link>
          </Button>
        }
      />
      <MediaLibraryView />
    </Can>
  );
}
