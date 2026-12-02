"use client";

import { useState } from "react";
import { Send } from "lucide-react";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";
import { Button } from "@/shared/components/ui/button";
import { usePublish } from "../hooks/use-publish";
import type { ArticleEditorView, EditorTranslation } from "../types/article-editor.types";
import { ChecklistDialog } from "./checklist-dialog";

interface PublishButtonProps {
  article: ArticleEditorView;
  translation: EditorTranslation;
  missing: number;
  beforePublish: () => Promise<void>;
  onMissing: () => void;
}

/**
 * Publish (F-J02): when something is missing, the first missing field is shown instead of the checklist.
 * Hidden for people without `publish` (they get "Submit for review" with spec 03 slice 6).
 */
export function PublishButton({ article, translation, missing, beforePublish, onMissing }: PublishButtonProps) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const publish = usePublish(article.id, translation.language);
  const live = translation.status === "published" || translation.status === "scheduled";
  if (!article.can.publish || live || article.archivedAt) return null;

  const start = async () => {
    await beforePublish();
    if (missing > 0) {
      toast.error(t("publishing.missingBeforePublish", { count: missing }));
      onMissing();
      return;
    }
    setOpen(true);
  };

  return (
    <>
      <Button type="button" className="min-h-11" onClick={() => void start()}>
        <Send className="size-4" aria-hidden />
        {t("publishing.actions.publish")}
        {missing ? <span className="rounded-full bg-primary-foreground/25 px-1.5 text-xs">{missing}</span> : null}
      </Button>
      <ChecklistDialog
        open={open}
        breaking={article.type === "breaking"}
        pending={publish.isPending}
        onOpenChange={setOpen}
        onConfirm={(checklist, risky) =>
          publish.mutate({ checklist, confirmRisky: risky }, { onSuccess: () => (setOpen(false), toast.success(t("publishing.published"))) })
        }
      />
    </>
  );
}
