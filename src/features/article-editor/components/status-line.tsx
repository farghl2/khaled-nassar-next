"use client";

import { useTranslation } from "react-i18next";
import { Button } from "@/shared/components/ui/button";
import { useReviewAction } from "../hooks/use-live-actions";
import type { ArticleEditorView, EditorTranslation } from "../types/article-editor.types";

/** Where this language stands: scheduled time (with Cancel), waiting for review, rejected with the reason, live. */
export function StatusLine({ article, translation }: { article: ArticleEditorView; translation: EditorTranslation }) {
  const { t, i18n } = useTranslation();
  const cancel = useReviewAction(article.id, translation.language);
  if (translation.status === "draft") return null;
  const at = translation.scheduledAt
    ? new Intl.DateTimeFormat(i18n.language === "en" ? "en-US" : "ar-KW-u-nu-latn", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Kuwait" }).format(new Date(translation.scheduledAt))
    : "";
  return (
    <div className="flex flex-wrap items-center gap-3 rounded-lg bg-muted p-3 text-sm">
      <span className="flex-1">
        {translation.status === "scheduled" ? t("publishing.schedule.scheduledFor", { time: at }) : t(`publishing.statusLine.${translation.status}`)}
        {translation.status === "rejected" && translation.rejectionReason ? <> — <q>{translation.rejectionReason}</q></> : null}
      </span>
      {translation.status === "scheduled" && article.can.publish ? (
        <Button type="button" size="sm" variant="outline" className="min-h-11 sm:min-h-8" disabled={cancel.isPending} onClick={() => cancel.mutate("cancel-schedule")}>
          {t("publishing.schedule.cancel")}
        </Button>
      ) : null}
    </div>
  );
}
