"use client";

import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Input } from "@/shared/components/ui/input";
import { normaliseTypedSlug } from "../lib/slug-typing";
import { Button } from "@/shared/components/ui/button";
import { useChangeSlug, useSlugCheck } from "../hooks/use-article";
import { useChangePublishedSlug } from "../hooks/use-live-actions";
import type { ArticleEditorView } from "../types/article-editor.types";
import { Field } from "./field";

const SITE = process.env.NEXT_PUBLIC_SITE_URL ?? "";

/** English slug (A-ART-07): cleaned while typing, live check with a suggestion, full URL preview. */
export function SlugField({ article, language, disabled }: { article: ArticleEditorView; language: string; disabled: boolean }) {
  const { t } = useTranslation();
  const [value, setValue] = useState(article.slug ?? "");
  const check = useSlugCheck(value.replace(/-+$/, ""), article.id);
  const change = useChangeSlug(article.id);
  const changePublished = useChangePublishedSlug(article.id);
  const taken = check.data && !check.data.available && value !== article.slug;
  const published = article.wasEverPublished;
  const locked = disabled || (published && !article.can.publish);
  const slug = value.replace(/-+$/, "");
  const dirty = slug.length >= 2 && slug !== article.slug && !taken;
  const save = () => {
    if (dirty && !published) change.mutate(slug);
  };

  return (
    <Field
      id="slug"
      label={t("editor.fields.slug")}
      required
      hint={article.wasEverPublished ? t("editor.hints.slugLocked") : t("editor.hints.slug")}
      error={taken ? t("editor.errors.slugTaken", { suggestion: check.data?.suggestion }) : change.isError || changePublished.isError ? t("editor.errors.slugInvalid") : undefined}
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
      {published && dirty ? (
        <div className="flex flex-col gap-2 rounded-md bg-warning-soft p-3 text-sm text-warning">
          <span>{t("editor.slugChange.warning", { old: article.slug })}</span>
          <Button type="button" size="sm" className="min-h-11 self-start" disabled={changePublished.isPending} onClick={() => changePublished.mutate(slug)}>
            {t("editor.slugChange.confirm")}
          </Button>
        </div>
      ) : null}
    </Field>
  );
}
