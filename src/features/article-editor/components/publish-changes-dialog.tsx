"use client";

import { useState } from "react";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";
import { Button } from "@/shared/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/shared/components/ui/dialog";
import { Textarea } from "@/shared/components/ui/textarea";
import { useChecklistQuestions } from "../hooks/use-publish";
import { usePublishChanges } from "../hooks/use-live-actions";
import type { ArticleEditorView, ArticleLanguage } from "../types/article-editor.types";
import { askedQuestions, checklistState, ChecklistFields, type ChecklistAnswers } from "./checklist-fields";

type Kind = "minor" | "update" | "correction";

/**
 * Publish changes to a live article (A-ART-05, F-J06): minor fix, update or correction (with what was
 * corrected). Update and correction ask the checklist again (spec 03 §2.9).
 */
export function PublishChangesDialog({ article, language, open, onOpenChange }: { article: ArticleEditorView; language: ArticleLanguage; open: boolean; onOpenChange: (open: boolean) => void }) {
  const { t } = useTranslation();
  const [kind, setKind] = useState<Kind>("minor");
  const [description, setDescription] = useState("");
  const [answers, setAnswers] = useState<ChecklistAnswers>({});
  const { data } = useChecklistQuestions(open);
  const mutation = usePublishChanges(article.id, language);
  const breaking = article.type === "breaking";
  const { risky, complete, list } = checklistState(askedQuestions(data ?? [], breaking), answers);
  const kinds: Kind[] = article.can.correct ? ["minor", "update", "correction"] : ["minor", "update"];
  const descriptionOk = kind !== "correction" || description.trim().length >= 10;
  const ready = descriptionOk && (kind === "minor" || complete);

  const submit = () =>
    mutation.mutate(
      { kind, ...(kind === "correction" ? { correctionDescription: description } : {}), ...(kind === "minor" ? {} : { checklist: list, confirmRisky: risky }) },
      { onSuccess: () => (onOpenChange(false), toast.success(t("publishing.changesPublished"))) },
    );

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{t("publishing.changes.title")}</DialogTitle>
          <DialogDescription>{t("publishing.changes.hint")}</DialogDescription>
        </DialogHeader>
        <div className="flex flex-col gap-2" role="radiogroup" aria-label={t("publishing.changes.kind")}>
          {kinds.map((item) => (
            <Button key={item} type="button" role="radio" aria-checked={kind === item} variant={kind === item ? "default" : "outline"} className="h-auto min-h-11 flex-col items-start py-2 text-start" onClick={() => setKind(item)}>
              <span className="font-semibold">{t(`publishing.changes.kinds.${item}.label`)}</span>
              <span className="text-xs font-normal opacity-80">{t(`publishing.changes.kinds.${item}.help`)}</span>
            </Button>
          ))}
        </div>
        {kind === "correction" ? (
          <label className="flex flex-col gap-1.5 text-sm font-semibold">
            {t("publishing.changes.correctionLabel")} <span className="sr-only">*</span>
            <Textarea dir="auto" rows={3} maxLength={1000} value={description} onChange={(e) => setDescription(e.target.value)} />
            {!descriptionOk && description ? <span className="text-destructive">{t("publishing.changes.correctionTooShort")}</span> : null}
          </label>
        ) : null}
        {kind !== "minor" && open ? <ChecklistFields breaking={breaking} answers={answers} onChange={setAnswers} /> : null}
        <div className="flex flex-wrap justify-end gap-2">
          <Button type="button" variant="outline" className="min-h-11" onClick={() => onOpenChange(false)}>{t("publishing.actions.cancel")}</Button>
          <Button type="button" className="min-h-11" disabled={!ready || mutation.isPending} variant={risky && kind !== "minor" ? "destructive" : "default"} onClick={submit}>
            {t("publishing.actions.publishChanges")}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
