"use client";

import { useTranslation } from "react-i18next";
import { Input } from "@/shared/components/ui/input";
import { Textarea } from "@/shared/components/ui/textarea";
import { TYPES_NEEDING_SOURCES, type ArticleType } from "@/shared/vocabulary/article-types";
import type { EditorSlots, WorkingCopyDto, WorkingCopyPatch } from "../types/article-editor.types";
import { BodyEditor } from "./body-editor";
import { Field } from "./field";
import { PointsField } from "./points-field";
import { SourcesField } from "./sources-field";

interface WritePaneProps extends EditorSlots {
  copy: WorkingCopyDto;
  type: ArticleType | null;
  wordCount: number;
  readOnly: boolean;
  dir: "rtl" | "ltr";
  onChange: (patch: WorkingCopyPatch) => void;
}

/** The writing area, in this order only: headline, subheadline, points, body, sources (A-ART-12). */
export function WritePane({ copy, type, wordCount, readOnly, dir, onChange, renderMediaPicker }: WritePaneProps) {
  const { t } = useTranslation();
  return (
    <div className="flex flex-col gap-5" dir={dir}>
      <section className="flex flex-col gap-5 rounded-lg border border-border bg-card p-4">
        <Field id="title" label={t("editor.fields.title")} required hint={t("editor.hints.title")} count={{ length: copy.title.length, min: 60, max: 90 }}>
          <Textarea id="title" dir="auto" rows={2} maxLength={120} readOnly={readOnly} value={copy.title} className="font-display text-lg font-bold" onChange={(e) => onChange({ title: e.target.value })} />
        </Field>
        <Field id="subheadline" label={t("editor.fields.subheadline")} count={{ length: copy.subheadline?.length ?? 0, max: 140 }}>
          <Input id="subheadline" dir="auto" maxLength={200} readOnly={readOnly} value={copy.subheadline ?? ""} className="min-h-11" onChange={(e) => onChange({ subheadline: e.target.value || null })} />
        </Field>
        <PointsField points={copy.whatHappened} readOnly={readOnly} onChange={(whatHappened) => onChange({ whatHappened })} />
        <BodyEditor blocks={copy.body} readOnly={readOnly} wordCount={wordCount} dir={dir} onChange={(body) => onChange({ body })} renderMediaPicker={renderMediaPicker} />
      </section>
      <SourcesField sources={copy.sources} required={type !== null && TYPES_NEEDING_SOURCES.includes(type)} readOnly={readOnly} onChange={(sources) => onChange({ sources })} />
    </div>
  );
}
