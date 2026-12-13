"use client";

import { useState } from "react";
import { Check, Siren, Search } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Input } from "@/shared/components/ui/input";
import { Label } from "@/shared/components/ui/label";
import { Skeleton } from "@/shared/components/ui/skeleton";
import type { BreakingArticleOptionDto, BreakingLanguage } from "@/shared/contracts/breaking.contract";
import { useDebounce } from "@/shared/utils/debounce";
import { useBreakingArticleOptions } from "../hooks/use-breaking";

interface BreakingArticleSearchProps {
  language: BreakingLanguage;
  selected: BreakingArticleOptionDto | null;
  onSelect: (article: BreakingArticleOptionDto) => void;
}

/** Breaking articles published in the language, newest first, with a search on the headline (spec 06 §8.2). */
export function BreakingArticleSearch({ language, selected, onSelect }: BreakingArticleSearchProps) {
  const { t } = useTranslation();
  const [text, setText] = useState("");
  const q = useDebounce(text.trim(), 300);
  const { data, isPending, isError, isFetching } = useBreakingArticleOptions(language, q);
  const id = "breaking-article-search";
  const field = t("breaking.form.article");

  let list;
  if (isPending) list = <Skeleton className="h-32 w-full" />;
  else if (isError) list = <p className="text-sm text-destructive">{t("breaking.form.searchError")}</p>;
  else if (data.length === 0) list = <p className="text-sm text-muted-foreground">{q ? t("breaking.form.noResults") : t("breaking.form.noArticles")}</p>;
  else
    list = (
      <ul className="flex flex-col divide-y divide-border rounded-lg border border-border" aria-busy={isFetching} aria-label={field}>
        {data.map((article) => {
          const isSelected = article.articleId === selected?.articleId;
          return (
            <li key={article.articleId}>
              <button
                type="button"
                aria-pressed={isSelected}
                onClick={() => onSelect(article)}
                className="flex min-h-11 w-full items-start gap-3 px-3 py-2.5 text-start hover:bg-muted focus-visible:bg-muted focus-visible:outline-none aria-pressed:bg-primary-soft"
              >
                {isSelected ? <Check className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden /> : <Siren className="mt-0.5 size-4 shrink-0 text-muted-foreground" aria-hidden />}
                <span lang={language} dir={language === "ar" ? "rtl" : "ltr"} className="min-w-0 flex-1 font-semibold">
                  {article.title}
                </span>
              </button>
            </li>
          );
        })}
      </ul>
    );

  return (
    <div className="flex flex-col gap-2">
      <Label htmlFor={id}>{field}</Label>
      <div className="relative">
        <Search className="pointer-events-none absolute start-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
        <Input id={id} type="search" value={text} onChange={(event) => setText(event.target.value)} placeholder={t("placeholders.search", { field })} className="min-h-11 ps-9" />
      </div>
      {list}
    </div>
  );
}
