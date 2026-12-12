"use client";

import { useState } from "react";
import { Trash2 } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Button } from "@/shared/components/ui/button";
import { useDeleteGoogleKey } from "../../hooks/use-site-settings";

/** "Remove key" in a danger card, with an in-page confirmation (spec 08 §8.1). */
export function RemoveKeyCard() {
  const { t } = useTranslation();
  const [confirming, setConfirming] = useState(false);
  const remove = useDeleteGoogleKey();
  return (
    <section aria-labelledby="remove-google-key" className="flex flex-col gap-3 rounded-xl border border-destructive/40 bg-card p-4">
      <h2 id="remove-google-key" className="font-semibold text-destructive">
        {t("settings.google.remove.title")}
      </h2>
      <p className="text-sm text-muted-foreground">{t("settings.google.remove.hint")}</p>
      {confirming ? (
        <div className="flex flex-wrap items-center gap-2" role="group" aria-label={t("settings.google.remove.confirm")}>
          <span className="text-sm font-medium">{t("settings.google.remove.confirm")}</span>
          <Button
            type="button"
            variant="destructive"
            className="min-h-11"
            disabled={remove.isPending}
            onClick={() => remove.mutate(undefined, { onSuccess: () => setConfirming(false) })}
          >
            {t("settings.google.remove.yes")}
          </Button>
          <Button type="button" variant="outline" className="min-h-11" onClick={() => setConfirming(false)}>
            {t("settings.google.remove.no")}
          </Button>
        </div>
      ) : (
        <Button type="button" variant="outline" className="min-h-11 self-start border-destructive/40 text-destructive" onClick={() => setConfirming(true)}>
          <Trash2 className="size-4" aria-hidden />
          {t("settings.google.remove.button")}
        </Button>
      )}
    </section>
  );
}
