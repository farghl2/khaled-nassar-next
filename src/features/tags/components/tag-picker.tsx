"use client";

import { useState, type KeyboardEvent } from "react";
import { X } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Label } from "@/shared/components/ui/label";
import type { TagSuggestionDto } from "@/shared/contracts/tags.contract";
import { useTagSuggestions } from "../hooks/use-tags";
import { NewTagCard } from "./new-tag-card";
import { TagSuggestionList } from "./tag-suggestion-list";

export type PickedTag = Pick<TagSuggestionDto, "id" | "nameAr" | "nameEn" | "kind"> & { slug?: string };

interface TagPickerProps {
  id: string;
  value: PickedTag[];
  onChange: (tags: PickedTag[]) => void;
  /** "single" for choosing the tag to keep when merging; no inline create there. */
  mode?: "multiple" | "single";
  excludeIds?: readonly string[];
  label?: string;
  allowCreate?: boolean;
}

/** Combobox with suggestions while typing and inline create (A-TAX-02, spec 04 §2.7). Exported for the editor. */
export function TagPicker({ id, value, onChange, mode = "multiple", excludeIds = [], label, allowCreate = mode === "multiple" }: TagPickerProps) {
  const { t, i18n } = useTranslation();
  const [text, setText] = useState("");
  const [active, setActive] = useState(0);
  const [creating, setCreating] = useState(false);
  const chosenIds = value.map((tag) => tag.id);
  const { data: suggestions = [] } = useTagSuggestions(text, [...excludeIds, ...chosenIds]);
  const typed = text.trim();
  const name = (tag: PickedTag) => (i18n.language === "en" ? tag.nameEn : tag.nameAr);
  const exact = suggestions.some((tag) => [tag.nameAr, tag.nameEn].some((n) => n.toLowerCase() === typed.toLowerCase()));
  const offerCreate = allowCreate && typed.length > 0 && !exact;
  const open = typed.length > 0 && !creating;
  const optionCount = suggestions.length + (offerCreate ? 1 : 0);

  const choose = (tag: PickedTag) => {
    onChange(mode === "single" ? [tag] : [...value, tag]);
    setText("");
    setActive(0);
    setCreating(false);
  };

  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === "ArrowDown") setActive((index) => Math.min(index + 1, optionCount - 1));
    else if (event.key === "ArrowUp") setActive((index) => Math.max(index - 1, 0));
    else if (event.key === "Escape") setText("");
    else if (event.key === "Enter" && open) {
      event.preventDefault();
      const picked = suggestions[active];
      if (picked) choose(picked);
      else if (offerCreate) setCreating(true);
    } else return;
    if (event.key !== "Enter") event.preventDefault();
  };

  return (
    <div className="space-y-1.5">
      <Label htmlFor={id}>{label ?? t("taxonomy.tags.picker.label")}</Label>
      <div className="flex flex-wrap items-center gap-1.5 rounded-md border border-input bg-background p-1.5 focus-within:ring-2 focus-within:ring-ring">
        {value.map((tag) => (
          <span key={tag.id} className="inline-flex items-center gap-1 rounded-full bg-primary-soft ps-3 text-sm text-primary">
            {name(tag)}
            <button type="button" className="inline-flex size-11 items-center justify-center rounded-full sm:size-8" aria-label={`${t("taxonomy.tags.picker.remove")}: ${name(tag)}`} onClick={() => onChange(value.filter((other) => other.id !== tag.id))}>
              <X className="size-3.5" aria-hidden />
            </button>
          </span>
        ))}
        {mode === "single" && value.length > 0 ? null : (
          <input
            id={id}
            role="combobox"
            aria-expanded={open}
            aria-controls={`${id}-listbox`}
            aria-activedescendant={open && optionCount > 0 ? `${id}-option-${active}` : undefined}
            aria-autocomplete="list"
            aria-describedby={`${id}-hint`}
            dir="auto"
            className="min-h-11 min-w-32 flex-1 bg-transparent px-2 text-sm outline-none sm:min-h-8"
            placeholder={t("taxonomy.tags.picker.placeholder")}
            value={text}
            onChange={(event) => {
              setText(event.target.value);
              setActive(0);
              setCreating(false);
            }}
            onKeyDown={onKeyDown}
            autoComplete="off"
          />
        )}
      </div>
      <p id={`${id}-hint`} className="text-xs text-muted-foreground">{t("taxonomy.tags.picker.hint")}</p>
      {open && optionCount > 0 ? (
        <TagSuggestionList id={id} suggestions={suggestions} active={active} createLabel={offerCreate ? t("taxonomy.tags.picker.addNew", { name: typed }) : null} onChoose={choose} onCreate={() => setCreating(true)} />
      ) : null}
      {creating ? (
        <div className="rounded-md border border-border bg-card">
          <NewTagCard idPrefix={id} typed={typed} onCreated={choose} onCancel={() => setCreating(false)} />
        </div>
      ) : null}
    </div>
  );
}
