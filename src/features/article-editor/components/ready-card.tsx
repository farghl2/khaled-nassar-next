"use client";

import { Check, CircleAlert } from "lucide-react";
import { useTranslation } from "react-i18next";
import type { EditorTranslation, RequirementCode } from "../types/article-editor.types";

/** "Ready to publish?": what is still missing; tapping an item jumps to its field (A-ART-12). */
export function ReadyCard({ requirements, onJump }: { requirements: EditorTranslation["requirements"]; onJump: (field: string) => void }) {
  const { t } = useTranslation();
  return (
    <section className="flex flex-col gap-3 rounded-lg border border-border bg-card p-4" aria-labelledby="ready-title">
      <div className="flex items-center justify-between">
        <h2 id="ready-title" className="font-semibold">{t("editor.ready.title")}</h2>
        <span className={requirements.length ? "text-sm font-semibold text-warning" : "text-sm font-semibold text-success"}>
          {requirements.length ? t("editor.ready.missing", { count: requirements.length }) : t("editor.ready.allSet")}
        </span>
      </div>
      {requirements.length === 0 ? (
        <p className="flex items-center gap-2 text-sm text-success"><Check className="size-4" aria-hidden />{t("editor.ready.allSetHint")}</p>
      ) : (
        <ul className="flex flex-col gap-1">
          {requirements.map((item) => (
            <li key={item.code}>
              <button type="button" className="flex min-h-11 w-full items-center gap-2 rounded-md px-2 text-start text-sm hover:bg-muted" onClick={() => onJump(item.field)}>
                <CircleAlert className="size-4 shrink-0 text-warning" aria-hidden />
                {t(`editor.requirements.${item.code as RequirementCode}`)}
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
