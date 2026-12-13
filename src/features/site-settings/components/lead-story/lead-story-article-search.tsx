"use client";

import { useState } from "react";
import { Check, FileText, Search } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Input } from "@/shared/components/ui/input";
import { Label } from "@/shared/components/ui/label";
import { Skeleton } from "@/shared/components/ui/skeleton";
import type { LeadStoryArticleDto, LeadStoryLanguage } from "@/shared/contracts/lead-story.contract";
import { useDebounce } from "@/shared/utils/debounce";
import { useLeadStoryArticleOptions } from "../../hooks/use-lead-story-pins";

interface LeadStoryArticleSearchProps {
  language: LeadStoryLanguage;
  selected: LeadStoryArticleDto | null;
  onSelect: (article: LeadStoryArticleDto) => void;
}

/** Published articles in the card's language, newest first, with a search on the headline (spec 06 §8.2). */
export function LeadStoryArticleSearch({ language, selected, onSelect }: LeadStoryArticleSearchProps) {
  const { t } = useTranslation();
  const [text, setText] = useState("");
  const q = useDebounce(text.trim(), 300);
  const { data, isPending, isError, isFetching } = useLeadStoryArticleOptions(language, q);
  const id = `lead-story-search-${language}`;
  const field = t("settings.leadStory.article");

  let list;
  if (isPending) list = <Skeleton className="h-32 w-full" />;
  else if (isError) list = <p className="text-sm text-destructive">{t("settings.leadStory.searchError")}</p>;
  else if (data.length === 0) list = <p className="text-sm text-muted-foreground">{q ? t("settings.leadStory.noResults") : t("settings.leadStory.noArticles")}</p>;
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
                {isSelected ? <Check className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden /> : <FileText className="mt-0.5 size-4 shrink-0 text-muted-foreground" aria-hidden />}
                <span className="min-w-0 flex-1">
                  <span lang={language} dir={language === "ar" ? "rtl" : "ltr"} className="block font-semibold">
                    {article.title}
                  </span>
                  <span className="block text-xs text-muted-foreground">{t("settings.leadStory.published", { date: article.publishedAt.slice(0, 10) })}</span>
                </span>
              </button>
            </li>
          );
        })}
      </ul>
    );

  return (
    <div className="flex flex-col gap-2 sm:col-span-2">
      <Label htmlFor={id}>{field}</Label>
      <div className="relative">
        <Search className="pointer-events-none absolute start-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
        <Input id={id} type="search" value={text} onChange={(event) => setText(event.target.value)} placeholder={t("placeholders.search", { field })} className="min-h-11 ps-9" />
      </div>
      {list}
    </div>
  );
}
