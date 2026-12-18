"use client";

import { useState } from "react";
import Link from "next/link";
import { MoreVertical, Pencil, Trash2 } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Badge } from "@/shared/components/ui/badge";
import { Button } from "@/shared/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/shared/components/ui/dropdown-menu";
import type { LiveUpdateDto } from "@/shared/contracts/live.contract";
import { useDeleteLiveUpdate } from "../hooks/use-live";
import { liveClock } from "../lib/live-time";

/** One update on the console: time, Key badge, text, photo; Edit and Delete (inline confirmation) while live. */
export function LiveUpdateRow({ coverageId, language, update, editable }: { coverageId: string; language: "ar" | "en"; update: LiveUpdateDto; editable: boolean }) {
  const { t } = useTranslation();
  const remove = useDeleteLiveUpdate(coverageId);
  const [confirming, setConfirming] = useState(false);

  return (
    <li className="flex flex-col gap-2 py-3">
      <div className="flex items-center justify-between gap-2">
        <span className="flex flex-wrap items-center gap-2 text-sm">
          <time dateTime={update.postedAt} className="font-semibold tabular-nums">
            {liveClock(update.postedAt, language)}
          </time>
          {update.isKey ? <Badge variant="destructive">{t("live.key")}</Badge> : null}
          {update.editedAt ? <span className="text-xs text-muted-foreground">{t("live.edited")}</span> : null}
        </span>
        {editable ? (
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button type="button" variant="ghost" size="icon" className="size-11" aria-label={t("liveEditor.update.actions")}>
                <MoreVertical className="size-4" aria-hidden />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuItem asChild className="min-h-11">
                <Link href={`/dashboard/live/${coverageId}/updates/${update.id}/edit`}>
                  <Pencil className="size-4" aria-hidden />
                  {t("liveEditor.update.edit")}
                </Link>
              </DropdownMenuItem>
              <DropdownMenuItem className="min-h-11 text-destructive" onSelect={() => setConfirming(true)}>
                <Trash2 className="size-4" aria-hidden />
                {t("liveEditor.update.delete")}
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        ) : null}
      </div>
      <p lang={language} dir={language === "ar" ? "rtl" : "ltr"} className="whitespace-pre-line">
        {update.text}
      </p>
      {update.image ? (
        // eslint-disable-next-line @next/next/no-img-element -- media CDN URL with its own sizes
        <img src={update.image.url} alt={update.image.alt ?? ""} width={update.image.width} height={update.image.height} loading="lazy" className="h-auto max-h-64 w-auto max-w-full rounded-md" />
      ) : null}
      {confirming ? (
        <div role="alert" className="flex flex-wrap items-center gap-2 rounded-md bg-destructive/10 p-2 text-sm">
          {t("liveEditor.update.deleteConfirm")}
          <Button type="button" variant="destructive" className="min-h-11" disabled={remove.isPending} onClick={() => remove.mutate(update.id, { onSettled: () => setConfirming(false) })}>
            {t("liveEditor.update.deleteYes")}
          </Button>
          <Button type="button" variant="ghost" className="min-h-11" onClick={() => setConfirming(false)}>
            {t("liveEditor.update.deleteNo")}
          </Button>
        </div>
      ) : null}
    </li>
  );
}
