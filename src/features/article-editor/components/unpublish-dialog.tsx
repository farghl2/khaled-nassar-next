"use client";

import { useState } from "react";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";
import { Button } from "@/shared/components/ui/button";
import { Checkbox } from "@/shared/components/ui/checkbox";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/shared/components/ui/dialog";
import { useUnpublish } from "../hooks/use-live-actions";
import type { ArticleEditorView, EditorTranslation } from "../types/article-editor.types";

/** Unpublish confirmation (A-ART-03). When the other language is live too, it asks whether to take it down (F-J05). */
export function UnpublishDialog({ article, translation, open, onOpenChange }: { article: ArticleEditorView; translation: EditorTranslation; open: boolean; onOpenChange: (open: boolean) => void }) {
  const { t } = useTranslation();
  const [both, setBoth] = useState(false);
  const unpublish = useUnpublish(article.id, translation.language);
  const otherLive = article.translations.some((item) => item.language !== translation.language && item.status === "published");
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t("publishing.unpublish.title")}</DialogTitle>
          <DialogDescription>{t("publishing.unpublish.hint")}</DialogDescription>
        </DialogHeader>
        {otherLive ? (
          <label className="flex min-h-11 items-center gap-3 text-sm">
            <Checkbox checked={both} onCheckedChange={(value) => setBoth(value === true)} />
            {t("publishing.unpublish.alsoOther")}
          </label>
        ) : null}
        <div className="flex flex-wrap justify-end gap-2">
          <Button type="button" variant="outline" className="min-h-11" onClick={() => onOpenChange(false)}>{t("publishing.actions.cancel")}</Button>
          <Button type="button" variant="destructive" className="min-h-11" disabled={unpublish.isPending} onClick={() => unpublish.mutate(both, { onSuccess: () => (onOpenChange(false), toast.success(t("publishing.unpublish.done"))) })}>
            {t("editor.actions.unpublish")}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
