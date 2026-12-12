"use client";

import { useTranslation } from "react-i18next";
import type { PageRowDto } from "@/shared/contracts/pages.contract";
import { cn } from "@/shared/utils/cn";

/** Draft, published (with "unpublished changes") or unpublished: words, not colour alone (A-UX-03). */
export function PageStatusBadge({ status, hasUnpublishedChanges }: Pick<PageRowDto, "status" | "hasUnpublishedChanges">) {
  const { t } = useTranslation();
  return (
    <span className="flex shrink-0 flex-col items-end gap-1 text-xs font-semibold">
      <span className={cn("rounded-full px-2 py-0.5", status === "published" ? "bg-primary-soft text-primary" : "bg-muted text-muted-foreground")}>{t(`settings.pages.status.${status}`)}</span>
      {status === "published" && hasUnpublishedChanges ? <span className="text-muted-foreground">{t("settings.pages.unpublishedChanges")}</span> : null}
    </span>
  );
}
