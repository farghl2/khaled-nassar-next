"use client";

import { Plus } from "lucide-react";
import { useTranslation } from "react-i18next";
import type { TagSuggestionDto } from "@/shared/contracts/tags.contract";
import { TAG_KIND_ICONS } from "./tag-kind-badge";

interface TagSuggestionListProps {
  id: string;
  suggestions: TagSuggestionDto[];
  active: number;
  /** Shown as the last option when no tag has exactly the typed name. */
  createLabel: string | null;
  onChoose: (tag: TagSuggestionDto) => void;
  onCreate: () => void;
}

/** The picker's listbox: both names, kind icon and article count; 44 px rows. */
export function TagSuggestionList({ id, suggestions, active, createLabel, onChoose, onCreate }: TagSuggestionListProps) {
  const { t } = useTranslation();
  return (
    <ul id={`${id}-listbox`} role="listbox" className="rounded-md border border-border bg-card shadow-sm">
      {suggestions.map((tag, index) => {
        const Icon = TAG_KIND_ICONS[tag.kind];
        return (
          <li
            key={tag.id}
            id={`${id}-option-${index}`}
            role="option"
            aria-selected={index === active}
            onMouseDown={(event) => event.preventDefault()}
            onClick={() => onChoose(tag)}
            className="flex min-h-11 cursor-pointer items-center gap-2 px-3 text-sm aria-selected:bg-muted"
          >
            <Icon className="size-4 text-muted-foreground" aria-hidden />
            <span className="flex-1">
              {tag.nameAr} · <span className="ltr" dir="ltr">{tag.nameEn}</span>
            </span>
            <span className="text-xs text-muted-foreground">{t("taxonomy.tags.picker.articles", { count: tag.articleCount })}</span>
          </li>
        );
      })}
      {createLabel ? (
        <li
          id={`${id}-option-${suggestions.length}`}
          role="option"
          aria-selected={active === suggestions.length}
          onClick={onCreate}
          className="flex min-h-11 cursor-pointer items-center gap-2 border-t border-border px-3 text-sm font-semibold text-primary aria-selected:bg-muted"
        >
          <Plus className="size-4" aria-hidden />
          {createLabel}
        </li>
      ) : null}
    </ul>
  );
}
