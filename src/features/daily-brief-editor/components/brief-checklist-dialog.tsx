"use client";

import { useState } from "react";
import { TriangleAlert } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Button } from "@/shared/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/shared/components/ui/dialog";
import { Skeleton } from "@/shared/components/ui/skeleton";
import { useBriefChecklistQuestions } from "../hooks/use-briefs";
import { briefChecklistState, briefQuestions, type ChecklistAnswers } from "../lib/brief-checklist";

export type ChecklistResult = { checklist: { questionId: string; answer: boolean }[]; confirmRisky: boolean };

interface BriefChecklistDialogProps {
  open: boolean;
  /** "Publish now" or "Schedule for 7:00": the confirm button's words. */
  confirmLabel: string;
  pending: boolean;
  onOpenChange: (open: boolean) => void;
  onConfirm: (result: ChecklistResult) => void;
}

/** The breaking-news checklist before a brief goes out (spec 06 §2.10): every question answered, a risky answer confirmed. */
export function BriefChecklistDialog({ open, confirmLabel, pending, onOpenChange, onConfirm }: BriefChecklistDialogProps) {
  const { t, i18n } = useTranslation();
  // Loaded with the page (the hook is called by the editor too), so a weak signal still lets the journalist answer.
  const { data, isPending } = useBriefChecklistQuestions();
  const [answers, setAnswers] = useState<ChecklistAnswers>({});
  const questions = briefQuestions(data ?? []);
  const { risky, complete, list } = briefChecklistState(questions, answers);

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        setAnswers({});
        onOpenChange(next);
      }}
    >
      <DialogContent className="max-h-[90dvh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{t("publishing.checklist.title")}</DialogTitle>
          <DialogDescription>{t("briefEditor.checklist.hint")}</DialogDescription>
        </DialogHeader>
        {isPending ? (
          <Skeleton className="h-40 w-full" />
        ) : (
          <ol className="flex flex-col gap-4">
            {questions.map((question, index) => (
              <li key={question.id}>
                <fieldset className="flex flex-col gap-2">
                  <legend className="mb-2 text-sm font-semibold">
                    {index + 1}. {i18n.language === "en" ? question.textEn : question.textAr}
                  </legend>
                  <div className="flex gap-2">
                    {([true, false] as const).map((value) => (
                      <Button key={String(value)} type="button" className="min-h-11 flex-1" variant={answers[question.id] === value ? "default" : "outline"} aria-pressed={answers[question.id] === value} onClick={() => setAnswers({ ...answers, [question.id]: value })}>
                        {value ? t("publishing.checklist.yes") : t("publishing.checklist.no")}
                      </Button>
                    ))}
                  </div>
                </fieldset>
              </li>
            ))}
          </ol>
        )}
        {risky ? (
          <p role="alert" className="flex items-start gap-2 rounded-md bg-warning-soft p-3 text-sm text-warning">
            <TriangleAlert className="mt-0.5 size-4 shrink-0" aria-hidden />
            {t("publishing.checklist.riskyWarning")}
          </p>
        ) : null}
        <div className="flex flex-wrap justify-end gap-2">
          <Button type="button" variant="outline" className="min-h-11" onClick={() => onOpenChange(false)}>
            {t("publishing.actions.cancel")}
          </Button>
          <Button type="button" className="min-h-11" disabled={isPending || !complete || pending} variant={risky ? "destructive" : "default"} onClick={() => onConfirm({ checklist: list, confirmRisky: risky })}>
            {risky ? t("publishing.actions.confirmPublish") : confirmLabel}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
