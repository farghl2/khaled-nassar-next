"use client";

import { TriangleAlert } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Button } from "@/shared/components/ui/button";
import { Skeleton } from "@/shared/components/ui/skeleton";
import type { ChecklistQuestionDto } from "@/shared/contracts/public-articles.contract";
import { useChecklistQuestions } from "../hooks/use-publish";

export type ChecklistAnswers = Record<string, boolean>;

export function askedQuestions(questions: readonly ChecklistQuestionDto[], breaking: boolean): ChecklistQuestionDto[] {
  return questions.filter((q) => q.isActive && (!breaking || q.inBreakingChecklist)).sort((a, b) => a.position - b.position);
}

export function checklistState(questions: readonly ChecklistQuestionDto[], answers: ChecklistAnswers) {
  const risky = questions.some((q) => q.riskyAnswer !== null && q.id in answers && (answers[q.id] ? "yes" : "no") === q.riskyAnswer);
  const complete = questions.length > 0 && questions.every((q) => q.id in answers);
  return { risky, complete, list: questions.map((q) => ({ questionId: q.id, answer: answers[q.id] === true })) };
}

/** The checklist questions with yes / no for each, and the risky-answer warning (A-ART-06). */
export function ChecklistFields({ breaking, answers, onChange }: { breaking: boolean; answers: ChecklistAnswers; onChange: (answers: ChecklistAnswers) => void }) {
  const { t, i18n } = useTranslation();
  const { data, isPending } = useChecklistQuestions(true);
  const questions = askedQuestions(data ?? [], breaking);
  const { risky } = checklistState(questions, answers);
  if (isPending) return <Skeleton className="h-40 w-full" />;
  return (
    <div className="flex flex-col gap-4">
      <ol className="flex flex-col gap-4">
        {questions.map((question, index) => (
          <li key={question.id}>
            <fieldset className="flex flex-col gap-2">
              <legend className="mb-2 text-sm font-semibold">{index + 1}. {i18n.language === "en" ? question.textEn : question.textAr}</legend>
              <div className="flex gap-2">
                {([true, false] as const).map((value) => (
                  <Button key={String(value)} type="button" className="min-h-11 flex-1" variant={answers[question.id] === value ? "default" : "outline"} aria-pressed={answers[question.id] === value} onClick={() => onChange({ ...answers, [question.id]: value })}>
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
    </div>
  );
}
