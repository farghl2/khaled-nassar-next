"use client";

import { useTranslation } from "react-i18next";
import { Input } from "@/shared/components/ui/input";
import { Textarea } from "@/shared/components/ui/textarea";
import type { ArticleEditorView, EditorTranslation, WorkingCopyDto, WorkingCopyPatch } from "../types/article-editor.types";
import { Field } from "./field";
import { SlugField } from "./slug-field";

interface SeoPaneProps {
  article: ArticleEditorView;
  translation: EditorTranslation;
  copy: WorkingCopyDto;
  readOnly: boolean;
  onChange: (patch: WorkingCopyPatch) => void;
}

/** URL and search (A-ART-07): slug, meta fields prefilled from the headline, Google and WhatsApp previews. */
export function SeoPane({ article, translation, copy, readOnly, onChange }: SeoPaneProps) {
  const { t } = useTranslation();
  const title = copy.metaTitle || translation.prefill.metaTitle || copy.title;
  const description = copy.metaDescription || translation.prefill.metaDescription;
  const path = `/${translation.language}/articles/${article.slug ?? "…"}`;
  return (
    <section className="flex flex-col gap-5 rounded-lg border border-border bg-card p-4" aria-labelledby="seo-title">
      <h2 id="seo-title" className="font-semibold">{t("editor.cards.seo")}</h2>
      <SlugField key={article.slug ?? ""} article={article} language={translation.language} disabled={readOnly} />
      <Field id="metaTitle" label={t("editor.fields.metaTitle")} count={{ length: copy.metaTitle?.length ?? 0, max: 70 }}>
        <Input id="metaTitle" dir="auto" maxLength={70} readOnly={readOnly} value={copy.metaTitle ?? ""} placeholder={translation.prefill.metaTitle} className="min-h-11" onChange={(e) => onChange({ metaTitle: e.target.value || null })} />
      </Field>
      <Field id="metaDescription" label={t("editor.fields.metaDescription")} hint={t("editor.hints.metaDescription")} count={{ length: copy.metaDescription?.length ?? 0, min: 120, max: 160 }}>
        <Textarea id="metaDescription" dir="auto" rows={3} maxLength={300} readOnly={readOnly} value={copy.metaDescription ?? ""} placeholder={translation.prefill.metaDescription} onChange={(e) => onChange({ metaDescription: e.target.value || null })} />
      </Field>
      <div className="flex flex-col gap-1 rounded-md border border-border p-3">
        <span className="text-xs font-semibold text-muted-foreground">{t("editor.previews.google")}</span>
        <span className="ltr text-xs text-success" dir="ltr">{path}</span>
        <span className="font-semibold text-primary" dir="auto">{title}</span>
        <span className="text-sm text-muted-foreground" dir="auto">{description.slice(0, 160)}</span>
      </div>
      <div className="flex flex-col gap-1 rounded-md bg-success-soft p-3">
        <span className="text-xs font-semibold text-muted-foreground">{t("editor.previews.whatsapp")}</span>
        <span className="font-semibold" dir="auto">{title}</span>
        <span className="text-sm" dir="auto">{description.slice(0, 90)}</span>
        <span className="ltr text-xs text-muted-foreground" dir="ltr">{path}</span>
      </div>
    </section>
  );
}
