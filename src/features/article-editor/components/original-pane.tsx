"use client";

import { useTranslation } from "react-i18next";
import { plainText } from "../lib/rich-text";
import type { EditorTranslation } from "../types/article-editor.types";

/** The other language beside the translation (A-ART-02 side by side), read-only, in its own direction. */
export function OriginalPane({ original }: { original: EditorTranslation }) {
  const { t } = useTranslation();
  const copy = original.copy;
  return (
    <aside dir={original.language === "ar" ? "rtl" : "ltr"} lang={original.language} className="flex flex-col gap-3 rounded-lg border border-dashed border-border bg-muted p-4" aria-label={t("editor.translation.originalLabel")}>
      <p className="text-xs font-semibold text-muted-foreground">{t("editor.translation.originalLabel")}</p>
      <h2 className="font-display text-lg font-bold">{copy.title}</h2>
      {copy.subheadline ? <p className="text-muted-foreground">{copy.subheadline}</p> : null}
      {copy.whatHappened.length ? <ul className="list-disc ps-5">{copy.whatHappened.map((point, i) => <li key={i}>{point}</li>)}</ul> : null}
      {copy.body.map((block, i) => {
        if ("content" in block) return <p key={i}>{plainText(block.content)}</p>;
        if (block.type === "list") return <ul key={i} className="list-disc ps-5">{block.items.map((item, j) => <li key={j}>{plainText(item)}</li>)}</ul>;
        if (block.type === "pull_quote") return <blockquote key={i} className="font-semibold">{block.text}</blockquote>;
        if ("caption" in block && block.caption) return <p key={i} className="text-sm text-muted-foreground">{block.caption}</p>;
        return null;
      })}
      {copy.sources.length ? <ol className="list-decimal ps-5 text-sm">{copy.sources.map((source, i) => <li key={i}>{source.description}</li>)}</ol> : null}
    </aside>
  );
}
