"use client";

import { useState } from "react";
import { Trash2 } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Button } from "@/shared/components/ui/button";

/** Delete after a second press, in a danger card at the end of the form page. */
export function DeleteCard({ id, text, confirmText, busy, onDelete }: { id: string; text: string; confirmText: string; busy: boolean; onDelete: () => void }) {
  const { t } = useTranslation();
  const [confirming, setConfirming] = useState(false);
  return (
    <section className="flex flex-col gap-3 rounded-xl border border-destructive/40 bg-card p-4" aria-labelledby={`${id}-danger-title`}>
      <h2 id={`${id}-danger-title`} className="font-semibold text-destructive">
        {t("worksAdmin.danger.title")}
      </h2>
      <p className="text-sm text-muted-foreground">{confirming ? confirmText : text}</p>
      <div className="flex flex-wrap gap-2">
        <Button type="button" variant="destructive" className="min-h-11" disabled={busy} onClick={() => (confirming ? onDelete() : setConfirming(true))}>
          <Trash2 className="size-4" aria-hidden />
          {confirming ? t("worksAdmin.danger.confirm") : t("worksAdmin.danger.delete")}
        </Button>
        {confirming ? (
          <Button type="button" variant="ghost" className="min-h-11" onClick={() => setConfirming(false)}>
            {t("worksAdmin.cancel")}
          </Button>
        ) : null}
      </div>
    </section>
  );
}
