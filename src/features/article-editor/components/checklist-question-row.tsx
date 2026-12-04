"use client";

import { useTranslation } from "react-i18next";
import { Button } from "@/shared/components/ui/button";
import { Input } from "@/shared/components/ui/input";
import { Switch } from "@/shared/components/ui/switch";
import type { ChecklistQuestionDto } from "@/shared/contracts/public-articles.contract";

/** One checklist question: wording in both languages, which answer is risky, breaking list, active. */
export function ChecklistQuestionRow({ question, onChange }: { question: ChecklistQuestionDto; onChange: (question: ChecklistQuestionDto) => void }) {
  const { t } = useTranslation();
  const risky: { value: ChecklistQuestionDto["riskyAnswer"]; label: string }[] = [
    { value: "yes", label: t("checklist.riskyYes") },
    { value: "no", label: t("checklist.riskyNo") },
    { value: null, label: t("checklist.riskyNone") },
  ];
  return (
    <div className={`flex flex-1 flex-col gap-3 rounded-lg border border-border p-3 ${question.isActive ? "bg-card" : "bg-muted opacity-75"}`}>
      <label className="flex flex-col gap-1 text-sm font-semibold">
        {t("checklist.textAr")}
        <Input dir="rtl" className="min-h-11" value={question.textAr} onChange={(e) => onChange({ ...question, textAr: e.target.value })} />
      </label>
      <label className="flex flex-col gap-1 text-sm font-semibold">
        {t("checklist.textEn")}
        <Input dir="ltr" className="min-h-11" value={question.textEn} onChange={(e) => onChange({ ...question, textEn: e.target.value })} />
      </label>
      <div className="flex flex-wrap gap-2" role="radiogroup" aria-label={t("checklist.risky")}>
        {risky.map((option) => (
          <Button key={String(option.value)} type="button" size="sm" role="radio" aria-checked={question.riskyAnswer === option.value} className="min-h-11 sm:min-h-8" variant={question.riskyAnswer === option.value ? "default" : "outline"} onClick={() => onChange({ ...question, riskyAnswer: option.value })}>
            {option.label}
          </Button>
        ))}
      </div>
      <label className="flex min-h-11 items-center justify-between gap-3 text-sm">
        {t("checklist.breaking")}
        <Switch checked={question.inBreakingChecklist} onCheckedChange={(value) => onChange({ ...question, inBreakingChecklist: value })} />
      </label>
      <label className="flex min-h-11 items-center justify-between gap-3 text-sm">
        {t("checklist.active")}
        <Switch checked={question.isActive} onCheckedChange={(value) => onChange({ ...question, isActive: value })} />
      </label>
    </div>
  );
}
