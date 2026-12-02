"use client";

import { Archive, Languages, Lock, RotateCcw, TriangleAlert } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Button } from "@/shared/components/ui/button";

interface EditorBannersProps {
  archived: boolean;
  lockHeldBy: string | null;
  conflict: boolean;
  hasBackup: boolean;
  /** "Original updated since translation" (A-ART-02): shown to staff only. */
  drift: boolean;
  refreshFailed: boolean;
  onMarkUpToDate: () => void;
  onRestoreBackup: () => void;
  onReload: () => void;
}

/** States that change what the editor allows (spec 03 §8): archived, opened elsewhere, conflict, unsent copy. */
export function EditorBanners({ archived, lockHeldBy, conflict, hasBackup, drift, refreshFailed, onMarkUpToDate, onRestoreBackup, onReload }: EditorBannersProps) {
  const { t } = useTranslation();
  const banner = "flex flex-wrap items-center gap-3 rounded-lg p-3 text-sm";
  return (
    <>
      {archived ? (
        <p className={`${banner} bg-muted`}><Archive className="size-4" aria-hidden />{t("editor.banners.archived")}</p>
      ) : null}
      {lockHeldBy ? (
        <p className={`${banner} bg-warning-soft text-warning`}><Lock className="size-4" aria-hidden />{t("editor.banners.openedElsewhere", { name: lockHeldBy })}</p>
      ) : null}
      {conflict ? (
        <div className={`${banner} bg-destructive-soft text-destructive`}>
          <TriangleAlert className="size-4" aria-hidden />
          <span className="flex-1">{t("editor.banners.conflict")}</span>
          <Button type="button" size="sm" variant="outline" className="min-h-11 sm:min-h-8" onClick={onReload}>{t("editor.actions.loadTheirs")}</Button>
        </div>
      ) : null}
      {drift ? (
        <div className={`${banner} bg-warning-soft text-warning`}>
          <Languages className="size-4" aria-hidden />
          <span className="flex-1">{t("editor.banners.drift")}</span>
          <Button type="button" size="sm" variant="outline" className="min-h-11 sm:min-h-8" onClick={onMarkUpToDate}>{t("editor.actions.markUpToDate")}</Button>
        </div>
      ) : null}
      {refreshFailed ? (
        <p className={`${banner} bg-destructive-soft text-destructive`}><TriangleAlert className="size-4" aria-hidden />{t("editor.banners.refreshFailed")}</p>
      ) : null}
      {hasBackup && !conflict ? (
        <div className={`${banner} bg-primary-soft`}>
          <RotateCcw className="size-4" aria-hidden />
          <span className="flex-1">{t("editor.banners.backup")}</span>
          <Button type="button" size="sm" className="min-h-11 sm:min-h-8" onClick={onRestoreBackup}>{t("editor.actions.restoreBackup")}</Button>
        </div>
      ) : null}
    </>
  );
}
