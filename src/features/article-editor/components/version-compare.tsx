"use client";

import { useMemo } from "react";
import { useTranslation } from "react-i18next";
import type { RevisionDto } from "@/shared/contracts/public-articles.contract";
import { revisionText, wordDiff } from "../lib/word-diff";

/** Two versions side by side as one text: additions underlined, removals struck through (not by colour alone). */
export function VersionCompare({ older, newer }: { older: RevisionDto; newer: RevisionDto }) {
  const { t } = useTranslation();
  const parts = useMemo(() => wordDiff(revisionText(older), revisionText(newer)), [older, newer]);
  return (
    <section className="flex flex-col gap-2 rounded-lg border border-border bg-card p-4" aria-labelledby="compare-title">
      <h2 id="compare-title" className="font-semibold">{t("versions.compare", { a: older.version, b: newer.version })}</h2>
      <p className="text-xs text-muted-foreground">{t("versions.legend")}</p>
      <div dir="auto" className="whitespace-pre-wrap leading-relaxed">
        {parts.map((part, index) =>
          part.kind === "same" ? (
            <span key={index}>{part.text}</span>
          ) : part.kind === "added" ? (
            <ins key={index} className="bg-success-soft text-success underline decoration-2">{part.text}</ins>
          ) : (
            <del key={index} className="bg-destructive-soft text-destructive line-through">{part.text}</del>
          ),
        )}
      </div>
    </section>
  );
}
