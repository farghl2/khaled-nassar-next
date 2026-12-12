"use client";

import Link from "next/link";
import { RotateCcw } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Button } from "@/shared/components/ui/button";
import type { SettingsHistoryEntryDto } from "@/shared/contracts/site-settings.contract";
import { usePageActions } from "../../hooks/use-pages";

type PageEntry = NonNullable<SettingsHistoryEntryDto["page"]>;

/** A page event in the change history (spec 08 §3.2): open the page, or restore that published version. */
export function PageHistoryDetail({ entry }: { entry: PageEntry }) {
  const { t } = useTranslation();
  const { restore } = usePageActions(entry.pageId);
  return (
    <div className="flex flex-wrap items-center gap-2">
      <Button asChild variant="outline" className="min-h-11">
        <Link href={`/dashboard/settings/pages/${entry.pageId}`}>{t("settings.pages.open")}</Link>
      </Button>
      <Button type="button" className="min-h-11" disabled={restore.isPending} onClick={() => restore.mutate(entry.revisionId)}>
        <RotateCcw className="size-4" aria-hidden />
        {t("settings.pages.restore")}
      </Button>
    </div>
  );
}
