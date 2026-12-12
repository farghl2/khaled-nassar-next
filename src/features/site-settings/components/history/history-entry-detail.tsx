"use client";

import { useState } from "react";
import { RotateCcw } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Button } from "@/shared/components/ui/button";
import { Skeleton } from "@/shared/components/ui/skeleton";
import { apiErrorOf } from "@/shared/lib/api-error";
import { useRestoreSettingsChange, useSettingsHistoryEntry } from "../../hooks/use-site-settings";
import { shownValue } from "../../lib/history-values";

/** Old and new values of the changed fields, and "Restore the old value" with an in-page confirmation. */
export function HistoryEntryDetail({ id }: { id: string }) {
  const { t } = useTranslation();
  const { data: entry, isPending, isError } = useSettingsHistoryEntry(id);
  const restore = useRestoreSettingsChange();
  const [confirming, setConfirming] = useState(false);

  if (isPending) return <Skeleton className="h-24 w-full rounded-lg" aria-busy="true" />;
  if (isError) return <p className="text-sm text-destructive">{t("settings.history.loadError")}</p>;

  const refused = apiErrorOf(restore.error).code === "SETTINGS_RESTORE_INVALID";
  return (
    <div className="flex flex-col gap-4">
      <dl className="flex flex-col gap-3">
        {entry.changedPaths.map((field) => (
          <div key={field} className="flex flex-col gap-1.5">
            <dt className="text-sm font-semibold">{t(`settings.${entry.settingKey}.fields.${field}` as "settings.identity.fields.siteName", { defaultValue: field })}</dt>
            <dd className="grid gap-2 sm:grid-cols-2">
              <ValueBox label={t("settings.history.before")} value={entry.before[field]} />
              <ValueBox label={t("settings.history.after")} value={entry.after[field]} />
            </dd>
          </div>
        ))}
      </dl>

      {refused ? (
        <p role="alert" className="rounded-lg bg-destructive-soft p-3 text-sm text-destructive">
          {t("settings.errors.SETTINGS_RESTORE_INVALID")}
        </p>
      ) : null}

      {confirming ? (
        <div role="alertdialog" aria-labelledby={`confirm-${id}`} className="flex flex-wrap items-center gap-2 rounded-lg bg-muted p-3">
          <p id={`confirm-${id}`} className="me-auto text-sm font-semibold">
            {t("settings.history.confirm")}
          </p>
          <Button type="button" className="min-h-11" disabled={restore.isPending} onClick={() => restore.mutate(id, { onSettled: () => setConfirming(false) })}>
            {t("settings.history.confirmYes")}
          </Button>
          <Button type="button" variant="outline" className="min-h-11" onClick={() => setConfirming(false)}>
            {t("settings.history.confirmNo")}
          </Button>
        </div>
      ) : (
        <Button type="button" variant="outline" className="min-h-11 self-start" onClick={() => setConfirming(true)}>
          <RotateCcw className="size-4" aria-hidden />
          {t("settings.history.restore")}
        </Button>
      )}
    </div>
  );
}

function ValueBox({ label, value }: { label: string; value: unknown }) {
  const { t } = useTranslation();
  const shown = shownValue(value);
  return (
    <div className="flex min-w-0 flex-col gap-1 rounded-md border border-border p-3">
      <span className="text-xs font-semibold text-muted-foreground">{label}</span>
      {shown.kind === "empty" ? <span className="text-sm text-muted-foreground">{t("settings.history.emptyValue")}</span> : null}
      {shown.kind === "colour" ? (
        <span className="flex items-center gap-2 text-sm">
          <span className="size-6 rounded border border-border" style={{ backgroundColor: shown.hex }} aria-hidden />
          <span dir="ltr" className="font-mono">
            {shown.hex.toUpperCase()}
          </span>
        </span>
      ) : null}
      {shown.kind === "bilingual" ? (
        <span className="flex flex-col gap-0.5 text-sm break-words">
          <span dir="rtl" lang="ar">
            {shown.ar}
          </span>
          <span dir="ltr" lang="en">
            {shown.en}
          </span>
        </span>
      ) : null}
      {shown.kind === "text" ? <span className="text-sm break-words">{shown.text}</span> : null}
      {shown.kind === "list" ? (
        <ol className="flex flex-col gap-0.5 text-sm">
          {shown.items.map((item, index) => (
            <li key={`${item.name}-${index}`} className={item.hidden ? "text-muted-foreground line-through" : undefined}>
              {t(`settings.navigation.names.${item.name}`, { defaultValue: item.name })}
              {item.detail ? (
                <span dir="ltr" className="ms-1 break-all text-muted-foreground">
                  {t(`settings.navigation.names.${item.detail}`, { defaultValue: item.detail })}
                </span>
              ) : null}
              {item.hidden ? <span className="sr-only"> ({t("settings.history.hidden")})</span> : null}
            </li>
          ))}
        </ol>
      ) : null}
    </div>
  );
}
