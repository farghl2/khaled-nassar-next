"use client";

import { Check, Sparkles, X } from "lucide-react";
import { useTranslation } from "react-i18next";
import type { EditorTranslation, ReadinessCode } from "../types/article-editor.types";

/** Answer readiness (A-ART-11): pass / improve items and a score. It never blocks publishing. */
export function ReadinessCard({ readiness }: { readiness: EditorTranslation["answerReadiness"] }) {
  const { t } = useTranslation();
  return (
    <details className="group rounded-lg border border-border bg-card">
      <summary className="flex min-h-11 cursor-pointer items-center justify-between gap-2 p-4 font-semibold">
        <span className="flex items-center gap-2"><Sparkles className="size-4 text-primary" aria-hidden />{t("editor.readiness.title")}</span>
        <span className="text-sm tabular-nums">{readiness.passed} / {readiness.total}</span>
      </summary>
      <div className="flex flex-col gap-2 px-4 pb-4">
        <p className="text-xs text-muted-foreground">{t("editor.readiness.hint")}</p>
        <ul className="flex flex-col gap-1.5">
          {readiness.items.map((item) => (
            <li key={item.code} className="flex items-start gap-2 text-sm">
              {item.ok ? <Check className="mt-0.5 size-4 text-success" aria-hidden /> : <X className="mt-0.5 size-4 text-warning" aria-hidden />}
              <span>{t(`editor.readiness.items.${item.code as ReadinessCode}`)}<span className="sr-only">{item.ok ? t("editor.readiness.pass") : t("editor.readiness.improve")}</span></span>
            </li>
          ))}
        </ul>
      </div>
    </details>
  );
}
