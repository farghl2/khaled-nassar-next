"use client";

import { useState, type KeyboardEvent } from "react";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { Search, X } from "lucide-react";
import { useTranslation } from "react-i18next";
import { queryKeys } from "@/shared/api/query-keys";
import { useDebounce } from "@/shared/utils/debounce";
import { articlePickerService } from "../services/article-picker.service";

export type PickedArticle = { id: string; title: string };

/** Choose one article by searching its headline (combobox with a result list). */
export function ArticlePicker({ id, value, onChange }: { id: string; value: PickedArticle | null; onChange: (article: PickedArticle | null) => void }) {
  const { t } = useTranslation();
  const [text, setText] = useState("");
  const [active, setActive] = useState(0);
  const q = useDebounce(text.trim(), 250);
  const { data: results = [], isFetching } = useQuery({
    queryKey: [...queryKeys.articles.all, "picker", q],
    queryFn: () => articlePickerService.search(q),
    enabled: q.length >= 2,
    placeholderData: keepPreviousData,
    meta: { silent: true },
  });
  const open = q.length >= 2;

  const choose = (index: number) => {
    const picked = results[index];
    if (!picked) return;
    onChange({ id: picked.id, title: picked.title });
    setText("");
  };
  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === "ArrowDown") setActive((index) => Math.min(index + 1, results.length - 1));
    else if (event.key === "ArrowUp") setActive((index) => Math.max(index - 1, 0));
    else if (event.key === "Enter" && open) choose(active);
    else if (event.key === "Escape") setText("");
    else return;
    event.preventDefault();
  };

  if (value)
    return (
      <div className="flex items-center gap-2 rounded-md bg-muted p-2 ps-3 text-sm">
        <span className="min-w-0 flex-1 font-medium">{value.title || t("articlePicker.untitled")}</span>
        <button type="button" id={id} className="inline-flex size-11 items-center justify-center rounded-full hover:bg-background sm:size-8" aria-label={t("articlePicker.change")} onClick={() => onChange(null)}>
          <X className="size-4" aria-hidden />
        </button>
      </div>
    );

  return (
    <div className="relative">
      <Search className="pointer-events-none absolute start-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
      <input
        id={id}
        role="combobox"
        aria-expanded={open}
        aria-controls={`${id}-results`}
        aria-activedescendant={open && results.length > 0 ? `${id}-result-${active}` : undefined}
        aria-autocomplete="list"
        dir="auto"
        value={text}
        onChange={(event) => (setText(event.target.value), setActive(0))}
        onKeyDown={onKeyDown}
        placeholder={t("articlePicker.placeholder")}
        autoComplete="off"
        className="min-h-11 w-full rounded-md border border-input bg-background ps-9 pe-3 text-sm outline-none focus:ring-2 focus:ring-ring sm:min-h-9"
      />
      {open ? (
        <ul id={`${id}-results`} role="listbox" className="mt-1 max-h-72 overflow-y-auto rounded-md border border-border bg-card shadow-sm">
          {results.length === 0 ? (
            <li className="p-3 text-sm text-muted-foreground">{isFetching ? t("articlePicker.searching") : t("articlePicker.none")}</li>
          ) : (
            results.map((article, index) => (
              <li
                key={article.id}
                id={`${id}-result-${index}`}
                role="option"
                aria-selected={index === active}
                className="flex min-h-11 cursor-pointer flex-col justify-center px-3 py-2 text-sm aria-selected:bg-muted"
                onMouseDown={(event) => (event.preventDefault(), choose(index))}
              >
                <span className="font-medium">{article.title || t("articlePicker.untitled")}</span>
                <span className="text-xs text-muted-foreground">
                  {article.published.length > 0 ? t("articlePicker.published", { languages: article.published.map((language) => t(`articlePicker.languages.${language}`)).join("، ") }) : t("articlePicker.notPublished")}
                </span>
              </li>
            ))
          )}
        </ul>
      ) : null}
    </div>
  );
}
