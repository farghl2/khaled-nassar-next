"use client";

import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Button } from "@/shared/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/shared/components/ui/dialog";
import { useChecklistQuestions } from "../hooks/use-publish";
import { askedQuestions, checklistState, ChecklistFields, type ChecklistAnswers } from "./checklist-fields";

interface ChecklistDialogProps {
  open: boolean;
  breaking: boolean;
  pending: boolean;
  onOpenChange: (open: boolean) => void;
  onConfirm: (answers: { questionId: string; answer: boolean }[], risky: boolean) => void;
}

/** The pre-publish checklist (A-ART-06), the one dialog the dashboard allows: every question answered, risky "yes" confirmed. */
export function ChecklistDialog({ open, breaking, pending, onOpenChange, onConfirm }: ChecklistDialogProps) {
  const { t } = useTranslation();
  const { data } = useChecklistQuestions(open);
  const [answers, setAnswers] = useState<ChecklistAnswers>({});
  const { risky, complete, list } = checklistState(askedQuestions(data ?? [], breaking), answers);

  return (
    <Dialog open={open} onOpenChange={(next) => (setAnswers({}), onOpenChange(next))}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{t("publishing.checklist.title")}</DialogTitle>
          <DialogDescription>{t("publishing.checklist.hint")}</DialogDescription>
        </DialogHeader>
        {open ? <ChecklistFields breaking={breaking} answers={answers} onChange={setAnswers} /> : null}
        <div className="flex flex-wrap justify-end gap-2">
          <Button type="button" variant="outline" className="min-h-11" onClick={() => onOpenChange(false)}>{t("publishing.actions.cancel")}</Button>
          <Button type="button" className="min-h-11" disabled={!complete || pending} variant={risky ? "destructive" : "default"} onClick={() => onConfirm(list, risky)}>
            {risky ? t("publishing.actions.confirmPublish") : t("publishing.actions.publish")}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
