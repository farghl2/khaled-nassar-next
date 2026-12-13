"use client";

import { useState } from "react";
import { Plus } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Button } from "@/shared/components/ui/button";
import type { BriefArticleOptionDto } from "@/shared/contracts/brief.contract";
import { emptyItem, linkArticle, MAX_ITEMS, MIN_ITEMS_TO_PUBLISH, moveItem, readiness, type EditableItem } from "../lib/brief-items";
import type { BriefLanguage } from "../services/brief.service";
import { BriefArticlePicker } from "./brief-article-picker";
import { BriefItemCard } from "./brief-item-card";

interface BriefItemListProps {
  items: EditableItem[];
  language: BriefLanguage;
  disabled: boolean;
  onChange: (items: EditableItem[]) => void;
}

/** The brief's 3 to 5 items, the "Add an item" button and the "needs at least 3" note (spec 06 §8.2). */
export function BriefItemList({ items, language, disabled, onChange }: BriefItemListProps) {
  const { t } = useTranslation();
  const [dragged, setDragged] = useState<number | null>(null);
  const [pickingFor, setPickingFor] = useState<string | null>(null);
  const { complete } = readiness(items);

  const replace = (index: number, item: EditableItem) => onChange(items.map((current, at) => (at === index ? item : current)));
  const pick = (option: BriefArticleOptionDto) => {
    const index = items.findIndex((item) => item.key === pickingFor);
    if (index >= 0) replace(index, linkArticle(items[index] as EditableItem, option));
  };

  return (
    <section className="flex flex-col gap-3" aria-labelledby="brief-items-title">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 id="brief-items-title" className="text-lg font-bold">{t("briefEditor.items.heading")}</h2>
        <span className="text-sm text-muted-foreground tabular-nums">{t("briefEditor.items.count", { count: items.length, max: MAX_ITEMS })}</span>
      </div>

      {items.length === 0 ? (
        <p className="rounded-xl border border-dashed border-border bg-card p-6 text-center text-muted-foreground">{t("briefEditor.items.empty")}</p>
      ) : (
        <ol className="flex flex-col gap-3">
          {items.map((item, index) => (
            <BriefItemCard
              key={item.key}
              item={item}
              index={index}
              total={items.length}
              language={language}
              disabled={disabled}
              dragging={dragged === index}
              onChange={(next) => replace(index, next)}
              onMove={(to) => onChange(moveItem(items, index, to))}
              onRemove={() => onChange(items.filter((_, at) => at !== index))}
              onLinkArticle={() => setPickingFor(item.key)}
              onDragStart={() => setDragged(index)}
              onDragEnd={() => setDragged(null)}
              onDropHere={() => {
                if (dragged !== null) onChange(moveItem(items, dragged, index));
                setDragged(null);
              }}
            />
          ))}
        </ol>
      )}

      {complete < MIN_ITEMS_TO_PUBLISH ? (
        <p role="status" className="rounded-lg bg-muted px-4 py-3 text-sm text-muted-foreground">
          {t("briefEditor.items.needMore", { count: MIN_ITEMS_TO_PUBLISH - complete })}
        </p>
      ) : null}

      <Button type="button" variant="outline" className="min-h-11 self-start" disabled={disabled || items.length >= MAX_ITEMS} onClick={() => onChange([...items, emptyItem()])}>
        <Plus className="size-4" aria-hidden />
        {items.length >= MAX_ITEMS ? t("briefEditor.items.full", { max: MAX_ITEMS }) : t("briefEditor.items.add")}
      </Button>

      <BriefArticlePicker open={pickingFor !== null} language={language} onOpenChange={(open) => {
          if (!open) setPickingFor(null);
        }} onPick={pick} />
    </section>
  );
}
