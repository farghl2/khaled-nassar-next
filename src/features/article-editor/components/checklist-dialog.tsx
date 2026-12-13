"use client";

import { useState, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { Button } from "@/shared/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/shared/components/ui/dialog";
import { useChecklistQuestions } from "../hooks/use-publish";
import { askedQuestions, checklistState, ChecklistFields, type ChecklistAnswers } from "./checklist-fields";
import { ScheduleField, toKuwaitIso } from "./schedule-field";

interface ChecklistDialogProps {
  open: boolean;
  breaking: boolean;
  pending: boolean;
  /** Offer "Schedule" next to "Publish now" (first publish only). */
  canSchedule?: boolean;
  onOpenChange: (open: boolean) => void;
  onConfirm: (answers: { questionId: string; answer: boolean }[], risky: boolean, publishAt?: string) => void;
  /** Shown above the questions, e.g. spec 06's "publishing replaces the breaking banner". */
  notice?: ReactNode;
}

/** The pre-publish checklist (A-ART-06), the one dialog the dashboard allows: every question answered, risky "yes" confirmed. */
export function ChecklistDialog({ open, breaking, pending, canSchedule = false, onOpenChange, onConfirm, notice = null }: ChecklistDialogProps) {
  const { t } = useTranslation();
  // Loaded when the page opens, not when the dialog does: a phone that loses its signal can still answer (F-J04).
  const { data } = useChecklistQuestions(true);
  const [answers, setAnswers] = useState<ChecklistAnswers>({});
  const [when, setWhen] = useState<"now" | "later">("now");
  const [at, setAt] = useState("");
  const { risky, complete, list } = checklistState(askedQuestions(data ?? [], breaking), answers);
  const later = canSchedule && when === "later";
  const ready = complete && (!later || at.length >= 16);

  return (
    <Dialog open={open} onOpenChange={(next) => (setAnswers({}), onOpenChange(next))}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{t("publishing.checklist.title")}</DialogTitle>
          <DialogDescription>{t("publishing.checklist.hint")}</DialogDescription>
        </DialogHeader>
        {open ? notice : null}
        {canSchedule ? <ScheduleField when={when} at={at} onWhen={setWhen} onAt={setAt} /> : null}
        {open ? <ChecklistFields breaking={breaking} answers={answers} onChange={setAnswers} /> : null}
        <div className="flex flex-wrap justify-end gap-2">
          <Button type="button" variant="outline" className="min-h-11" onClick={() => onOpenChange(false)}>{t("publishing.actions.cancel")}</Button>
          <Button type="button" className="min-h-11" disabled={!ready || pending} variant={risky ? "destructive" : "default"} onClick={() => onConfirm(list, risky, later ? toKuwaitIso(at) : undefined)}>
            {risky ? t("publishing.actions.confirmPublish") : later ? t("publishing.schedule.confirm") : t("publishing.actions.publish")}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
