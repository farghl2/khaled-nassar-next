"use client";

import { useState } from "react";
import { ArrowDown, ArrowUp, Plus, Save } from "lucide-react";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";
import { Button } from "@/shared/components/ui/button";
import { Skeleton } from "@/shared/components/ui/skeleton";
import type { ChecklistQuestionDto } from "@/shared/contracts/public-articles.contract";
import { useChecklistQuestions } from "../hooks/use-publish";
import { useReplaceChecklist } from "../hooks/use-live-actions";
import { ChecklistQuestionRow } from "./checklist-question-row";

/** Owner page for the pre-publish checklist (A-ART-06): edit, order, deactivate, add questions. */
export function ChecklistSettings() {
  const { t } = useTranslation();
  const { data, isPending } = useChecklistQuestions(true);
  const [draft, setDraft] = useState<ChecklistQuestionDto[] | null>(null);
  const save = useReplaceChecklist();
  const rows = draft ?? data ?? [];
  if (isPending) return <Skeleton className="h-80 w-full rounded-lg" aria-busy="true" />;
  const set = (next: ChecklistQuestionDto[]) => setDraft(next);
  const move = (index: number, delta: -1 | 1) => {
    const target = index + delta;
    if (target < 0 || target >= rows.length) return;
    const next = [...rows];
    [next[index], next[target]] = [next[target]!, next[index]!];
    set(next);
  };
  return (
    <div className="flex flex-col gap-4 pb-24 sm:pb-0">
      <ol className="flex flex-col gap-3">
        {rows.map((question, index) => (
          <li key={question.id} className="flex gap-2">
            <div className="flex flex-col">
              <Button type="button" variant="ghost" size="icon" className="size-11" aria-label={t("editor.actions.moveUp")} onClick={() => move(index, -1)}><ArrowUp className="size-4" aria-hidden /></Button>
              <Button type="button" variant="ghost" size="icon" className="size-11" aria-label={t("editor.actions.moveDown")} onClick={() => move(index, 1)}><ArrowDown className="size-4" aria-hidden /></Button>
            </div>
            <ChecklistQuestionRow question={question} onChange={(next) => set(rows.map((row, i) => (i === index ? next : row)))} />
          </li>
        ))}
      </ol>
      <Button type="button" variant="outline" className="min-h-11 self-start" onClick={() => set([...rows, { id: crypto.randomUUID(), textAr: "", textEn: "", riskyAnswer: "yes", inBreakingChecklist: false, isActive: true, position: rows.length + 1 }])}>
        <Plus className="size-4" aria-hidden />{t("checklist.add")}
      </Button>
      <div data-action-bar className="fixed inset-x-0 bottom-(--dashboard-bottom-bar) border-t border-border bg-card p-3 sm:static sm:border-0 sm:bg-transparent sm:p-0">
        <Button type="button" className="min-h-11 w-full sm:w-auto" disabled={!draft || save.isPending} onClick={() => save.mutate(rows, { onSuccess: () => (setDraft(null), toast.success(t("checklist.saved"))) })}>
          <Save className="size-4" aria-hidden />{t("checklist.save")}
        </Button>
      </div>
    </div>
  );
}

