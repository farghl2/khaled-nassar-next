"use client";

import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Input } from "@/shared/components/ui/input";
import { normaliseTypedSlug } from "../lib/slug-typing";
import { useChangeSlug, useSlugCheck } from "../hooks/use-article";
import type { ArticleEditorView } from "../types/article-editor.types";
import { Field } from "./field";

const SITE = process.env.NEXT_PUBLIC_SITE_URL ?? "";

/** English slug (A-ART-07): cleaned while typing, live check with a suggestion, full URL preview. */
export function SlugField({ article, language, disabled }: { article: ArticleEditorView; language: string; disabled: boolean }) {
  const { t } = useTranslation();
  const [value, setValue] = useState(article.slug ?? "");
  const check = useSlugCheck(value.replace(/-+$/, ""), article.id);
  const change = useChangeSlug(article.id);
  const taken = check.data && !check.data.available && value !== article.slug;
  const locked = disabled || article.wasEverPublished;
  const save = () => {
    const slug = value.replace(/-+$/, "");
    if (slug.length >= 2 && slug !== article.slug && !taken) change.mutate(slug);
  };

  return (
    <Field
      id="slug"
      label={t("editor.fields.slug")}
      required
      hint={article.wasEverPublished ? t("editor.hints.slugLocked") : t("editor.hints.slug")}
      error={taken ? t("editor.errors.slugTaken", { suggestion: check.data?.suggestion }) : change.isError ? t("editor.errors.slugInvalid") : undefined}
      count={{ length: value.length, max: 80 }}
    >
      <Input
        id="slug"
        dir="ltr"
        className="ltr min-h-11"
        value={value}
        readOnly={locked}
        placeholder="kuwait-media-law-explained"
        onChange={(event) => setValue(normaliseTypedSlug(event.target.value))}
        onBlur={save}
      />
      <p className="ltr break-all text-xs text-muted-foreground" dir="ltr">{`${SITE}/${language}/articles/${value || "…"}`}</p>
    </Field>
  );
}
