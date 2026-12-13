"use client";

import { useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { Send } from "lucide-react";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";
import { Button } from "@/shared/components/ui/button";
import { usePublish } from "../hooks/use-publish";
import { useRepublish, useSchedule } from "../hooks/use-live-actions";
import type { ArticleEditorView, EditorTranslation } from "../types/article-editor.types";
import { ChecklistDialog } from "./checklist-dialog";
import { PublishChangesDialog } from "./publish-changes-dialog";

interface PublishButtonProps {
  article: ArticleEditorView;
  translation: EditorTranslation;
  missing: number;
  beforePublish: () => Promise<void>;
  onMissing: () => void;
  /** Spec 06's replace notice for a breaking article, from the page (EditorSlots.renderBreakingNotice). */
  breakingNotice?: ReactNode;
}

/**
 * The main action (F-J02, F-J06): Publish a draft, Publish again after an unpublish, or Publish changes
 * to a live article. When something is missing, the first missing field is shown instead.
 * Hidden for people without `publish`: they get "Submit for review" (ReviewButtons).
 */
export function PublishButton({ article, translation, missing, beforePublish, onMissing, breakingNotice = null }: PublishButtonProps) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const router = useRouter();
  const distribute = () => router.push(`/dashboard/articles/${article.id}/${translation.language}/distribute`);
  const publish = usePublish(article.id, translation.language);
  const republish = useRepublish(article.id, translation.language);
  const schedule = useSchedule(article.id, translation.language);
  const status = translation.status;
  const changes = status === "published";
  if (!article.can.publish || article.archivedAt || status === "scheduled" || (changes && !translation.hasUnpublishedChanges)) return null;

  const start = async () => {
    await beforePublish();
    if (missing > 0) {
      toast.error(t("publishing.missingBeforePublish", { count: missing }));
      onMissing();
      return;
    }
    setOpen(true);
  };
  const mutation = status === "unpublished" ? republish : publish;
  const label = changes ? t("publishing.actions.publishChanges") : status === "unpublished" ? t("publishing.actions.republish") : t("publishing.actions.publish");

  return (
    <>
      <Button type="button" className="min-h-11" onClick={() => void start()}>
        <Send className="size-4" aria-hidden />
        {label}
        {missing ? <span className="rounded-full bg-primary-foreground/25 px-1.5 text-xs">{missing}</span> : null}
      </Button>
      {changes ? (
        <PublishChangesDialog article={article} language={translation.language} open={open} onOpenChange={setOpen} />
      ) : (
        <ChecklistDialog
          open={open}
          breaking={article.type === "breaking"}
          notice={article.type === "breaking" ? breakingNotice : null}
          pending={mutation.isPending || schedule.isPending}
          canSchedule={status !== "unpublished"}
          onOpenChange={setOpen}
          onConfirm={(checklist, risky, publishAt) =>
            publishAt
              ? schedule.mutate({ checklist, confirmRisky: risky, publishAt }, { onSuccess: () => (setOpen(false), toast.success(t("publishing.schedule.done"))) })
              : mutation.mutate({ checklist, confirmRisky: risky }, { onSuccess: () => (setOpen(false), toast.success(t("publishing.published")), distribute()) })
          }
        />
      )}
    </>
  );
}
