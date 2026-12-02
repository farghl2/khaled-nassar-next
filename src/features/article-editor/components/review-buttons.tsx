"use client";

import { useState } from "react";
import { Ban, SendHorizontal, Undo2 } from "lucide-react";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";
import { Button } from "@/shared/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/shared/components/ui/dialog";
import { Textarea } from "@/shared/components/ui/textarea";
import { useReject, useReviewAction } from "../hooks/use-live-actions";
import type { ArticleEditorView, EditorTranslation } from "../types/article-editor.types";

/**
 * Review (A-USER-02, F-J22): without `publish`, "Submit for review" replaces Publish and a submission
 * can be withdrawn; people who can publish see "Reject" (with a reason) next to Publish.
 */
export function ReviewButtons({ article, translation, missing, beforeSubmit, onMissing }: { article: ArticleEditorView; translation: EditorTranslation; missing: number; beforeSubmit: () => Promise<void>; onMissing: () => void }) {
  const { t } = useTranslation();
  const action = useReviewAction(article.id, translation.language);
  const reject = useReject(article.id, translation.language);
  const [rejecting, setRejecting] = useState(false);
  const [reason, setReason] = useState("");
  const status = translation.status;
  const submit = async () => {
    await beforeSubmit();
    if (missing > 0) return (toast.error(t("publishing.missingBeforePublish", { count: missing })), onMissing());
    action.mutate("submit", { onSuccess: () => toast.success(t("publishing.review.submitted")) });
  };

  return (
    <>
      {article.can.submit && (status === "draft" || status === "rejected") ? (
        <Button type="button" className="min-h-11" disabled={action.isPending} onClick={() => void submit()}><SendHorizontal className="size-4" aria-hidden />{t("publishing.review.submit")}</Button>
      ) : null}
      {status === "ready_for_review" && !article.can.publish ? (
        <Button type="button" variant="outline" className="min-h-11" disabled={action.isPending} onClick={() => action.mutate("withdraw")}><Undo2 className="size-4" aria-hidden />{t("publishing.review.withdraw")}</Button>
      ) : null}
      {status === "ready_for_review" && article.can.publish ? (
        <Button type="button" variant="outline" className="min-h-11" onClick={() => setRejecting(true)}><Ban className="size-4" aria-hidden />{t("publishing.review.reject")}</Button>
      ) : null}
      <Dialog open={rejecting} onOpenChange={setRejecting}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t("publishing.review.rejectTitle")}</DialogTitle>
            <DialogDescription>{t("publishing.review.rejectHint")}</DialogDescription>
          </DialogHeader>
          <Textarea dir="auto" rows={3} maxLength={500} value={reason} onChange={(e) => setReason(e.target.value)} aria-label={t("publishing.review.reason")} />
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" className="min-h-11" onClick={() => setRejecting(false)}>{t("publishing.actions.cancel")}</Button>
            <Button type="button" variant="destructive" className="min-h-11" disabled={!reason.trim() || reject.isPending} onClick={() => reject.mutate(reason, { onSuccess: () => (setRejecting(false), setReason("")) })}>
              {t("publishing.review.reject")}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
