"use client";

import { useState } from "react";
import { Trash2 } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Button } from "@/shared/components/ui/button";
import { useDeleteStoryFile } from "../hooks/use-story-files";

/** Delete a draft that was never public, with an in-page confirmation (spec 05 §8 "Danger card"). */
export function DangerCard({ fileId }: { fileId: string }) {
  const { t } = useTranslation();
  const [confirming, setConfirming] = useState(false);
  const remove = useDeleteStoryFile(fileId);
  return (
    <section className="flex flex-col gap-3 rounded-xl border border-destructive/40 bg-card p-4" aria-labelledby="file-danger-title">
      <h2 id="file-danger-title" className="font-semibold text-destructive">{t("storyFiles.danger.title")}</h2>
      <p className="text-sm text-muted-foreground">{confirming ? t("storyFiles.danger.confirmText") : t("storyFiles.danger.text")}</p>
      <div className="flex flex-wrap gap-2">
        <Button variant="destructive" className="min-h-11" disabled={remove.isPending} onClick={() => (confirming ? remove.mutate() : setConfirming(true))}>
          <Trash2 className="size-4" aria-hidden />
          {confirming ? t("storyFiles.danger.confirm") : t("storyFiles.danger.delete")}
        </Button>
        {confirming ? <Button variant="ghost" className="min-h-11" onClick={() => setConfirming(false)}>{t("storyFiles.cancel")}</Button> : null}
      </div>
    </section>
  );
}
