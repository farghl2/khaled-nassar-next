"use client";

import { useState } from "react";
import { TriangleAlert } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Button } from "@/shared/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/shared/components/ui/dialog";
import { Skeleton } from "@/shared/components/ui/skeleton";
import type { ChecklistQuestionDto } from "@/shared/contracts/public-articles.contract";
import { useChecklistQuestions } from "../hooks/use-publish";

interface ChecklistDialogProps {
  open: boolean;
  breaking: boolean;
  pending: boolean;
  onOpenChange: (open: boolean) => void;
  onConfirm: (answers: { questionId: string; answer: boolean }[], risky: boolean) => void;
}

const asked = (questions: ChecklistQuestionDto[], breaking: boolean) =>
  questions.filter((q) => q.isActive && (!breaking || q.inBreakingChecklist)).sort((a, b) => a.position - b.position);

/** The pre-publish checklist (A-ART-06), the one dialog the dashboard allows: every question answered, risky "yes" confirmed. */
export function ChecklistDialog({ open, breaking, pending, onOpenChange, onConfirm }: ChecklistDialogProps) {
  const { t, i18n } = useTranslation();
  const { data, isPending } = useChecklistQuestions(open);
  const [answers, setAnswers] = useState<Record<string, boolean>>({});
  const questions = asked(data ?? [], breaking);
  const risky = questions.some((q) => q.riskyAnswer !== null && q.id in answers && (answers[q.id] ? "yes" : "no") === q.riskyAnswer);
  const complete = questions.length > 0 && questions.every((q) => q.id in answers);

  return (
    <Dialog open={open} onOpenChange={(next) => (setAnswers({}), onOpenChange(next))}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{t("publishing.checklist.title")}</DialogTitle>
          <DialogDescription>{t("publishing.checklist.hint")}</DialogDescription>
        </DialogHeader>
        {isPending ? <Skeleton className="h-40 w-full" /> : null}
        <ol className="flex flex-col gap-4">
          {questions.map((question, index) => (
            <li key={question.id}>
              <fieldset className="flex flex-col gap-2">
                <legend className="mb-2 text-sm font-semibold">{index + 1}. {i18n.language === "en" ? question.textEn : question.textAr}</legend>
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
        {risky ? (
          <p role="alert" className="flex items-start gap-2 rounded-md bg-warning-soft p-3 text-sm text-warning">
            <TriangleAlert className="mt-0.5 size-4 shrink-0" aria-hidden />
            {t("publishing.checklist.riskyWarning")}
          </p>
        ) : null}
        <div className="flex flex-wrap justify-end gap-2">
          <Button type="button" variant="outline" className="min-h-11" onClick={() => onOpenChange(false)}>{t("publishing.actions.cancel")}</Button>
          <Button type="button" className="min-h-11" disabled={!complete || pending} variant={risky ? "destructive" : "default"} onClick={() => onConfirm(questions.map((q) => ({ questionId: q.id, answer: answers[q.id] === true })), risky)}>
            {risky ? t("publishing.actions.confirmPublish") : t("publishing.actions.publish")}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
