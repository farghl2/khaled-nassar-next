"use client";

import { Plus, X } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Button } from "@/shared/components/ui/button";
import { Input } from "@/shared/components/ui/input";
import type { WorkingCopyDto } from "../types/article-editor.types";

type Source = WorkingCopyDto["sources"][number];

/** "How we know": repeatable rows of description + link, each removable (A-ART-12, R-ART-03). */
export function SourcesField({ sources, required, readOnly, onChange }: { sources: Source[]; required: boolean; readOnly: boolean; onChange: (sources: Source[]) => void }) {
  const { t } = useTranslation();
  const set = (index: number, patch: Partial<Source>) => onChange(sources.map((source, i) => (i === index ? { ...source, ...patch } : source)));
  return (
    <section className="flex flex-col gap-3 rounded-lg border border-border bg-card p-4" aria-labelledby="sources-title">
      <div className="flex items-center justify-between gap-2">
        <h2 id="sources-title" className="font-semibold">{t("editor.fields.sources")}</h2>
        <span className="text-xs text-muted-foreground">{required ? t("editor.hints.sourcesRequired") : t("editor.optional")}</span>
      </div>
      <ol className="flex flex-col gap-2">
        {sources.map((source, index) => (
          <li key={index} className="grid grid-cols-[auto_1fr_auto] items-center gap-2 sm:grid-cols-[auto_1fr_1fr_auto]">
            <span className="w-5 text-center text-sm text-muted-foreground">{index + 1}</span>
            <Input
              id={`sources.${index}`}
              dir="auto"
              value={source.description}
              readOnly={readOnly}
              maxLength={300}
              aria-label={t("editor.fields.sourceDescription")}
              placeholder={t("editor.fields.sourceDescription")}
              className="min-h-11"
              onChange={(event) => set(index, { description: event.target.value })}
            />
            <Input
              dir="ltr"
              type="url"
              value={source.url ?? ""}
              readOnly={readOnly}
              aria-label={t("editor.fields.sourceLink")}
              placeholder="https://"
              className="col-start-2 min-h-11 sm:col-start-auto"
              onChange={(event) => set(index, { url: event.target.value || null })}
            />
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="row-start-1 size-11 sm:row-start-auto"
              disabled={readOnly}
              aria-label={t("editor.actions.removeSource")}
              onClick={() => onChange(sources.filter((_, i) => i !== index))}
            >
              <X className="size-4" aria-hidden />
            </Button>
          </li>
        ))}
      </ol>
      {!readOnly ? (
        <Button type="button" variant="outline" size="sm" className="min-h-11 self-start" onClick={() => onChange([...sources, { description: "", url: null }])}>
          <Plus className="size-4" aria-hidden />
          {t("editor.actions.addSource")}
        </Button>
      ) : null}
    </section>
  );
}
