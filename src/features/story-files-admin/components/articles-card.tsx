"use client";

import Link from "next/link";
import { Newspaper } from "lucide-react";
import { useTranslation } from "react-i18next";
import type { StoryFileEditorViewDto } from "@/shared/contracts/story-files.contract";

/** Articles in this file, read only; linking is done from the article editor (spec 05 §8). */
export function ArticlesCard({ file }: { file: StoryFileEditorViewDto }) {
  const { t } = useTranslation();
  return (
    <section className="flex flex-col gap-3 rounded-xl border border-border bg-card p-4" aria-labelledby="file-articles-title">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 id="file-articles-title" className="flex items-center gap-2 font-semibold">
          <Newspaper className="size-4 text-primary" aria-hidden />
          {t("storyFiles.cards.articles")} <span className="text-sm font-normal text-muted-foreground">{file.articles.length}</span>
        </h2>
        {file.articles.length > 0 ? (
          <Link className="inline-flex min-h-11 items-center text-sm text-primary underline" href={`/dashboard/articles?file=${file.id}`}>{t("storyFiles.articles.inList")}</Link>
        ) : null}
      </div>
      {file.articles.length === 0 ? (
        <p className="text-sm text-muted-foreground">{t("storyFiles.articles.empty")}</p>
      ) : (
        <ul className="divide-y divide-border rounded-lg border border-border">
          {file.articles.map((article) => (
            <li key={article.id} className="flex flex-wrap items-center gap-2 p-3">
              <Link className="min-h-11 min-w-0 flex-[1_1_14rem] content-center font-medium hover:underline" href={`/dashboard/articles/${article.id}/${article.perLanguage[0]?.language ?? "ar"}`}>
                {article.title || t("storyFiles.untitled")}
              </Link>
              <span className="flex flex-wrap gap-2 text-xs text-muted-foreground">
                {article.perLanguage.map((entry) => (
                  <span key={entry.language}>{t(`storyFiles.languages.${entry.language}`)}: {t(`articles.statuses.${entry.status}`, { defaultValue: entry.status })}</span>
                ))}
              </span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
