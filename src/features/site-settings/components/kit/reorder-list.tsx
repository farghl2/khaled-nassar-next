"use client";

import type { ReactNode } from "react";
import { ChevronDown, ChevronUp } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Button } from "@/shared/components/ui/button";

interface ReorderListProps<Item> {
  label: string;
  items: readonly Item[];
  itemKey: (item: Item) => string;
  /** The row's name, used in the move buttons' labels ("Move Opinion up"). */
  itemName: (item: Item) => string;
  renderItem: (item: Item, index: number) => ReactNode;
  onChange: (items: Item[]) => void;
}

/** Moves `items[from]` one place up (-1) or down (+1). */
export function moveItem<Item>(items: readonly Item[], from: number, step: -1 | 1): Item[] {
  const to = from + step;
  if (to < 0 || to >= items.length) return [...items];
  const next = [...items];
  [next[from], next[to]] = [next[to] as Item, next[from] as Item];
  return next;
}

/**
 * An ordered list with 44 px up and down buttons on every row (spec 08 §8.1): works by keyboard and
 * touch without dragging. Each row's own controls (a switch, a label) come from `renderItem`.
 */
export function ReorderList<Item>({ label, items, itemKey, itemName, renderItem, onChange }: ReorderListProps<Item>) {
  const { t } = useTranslation();
  return (
    <ol aria-label={label} className="flex flex-col gap-2">
      {items.map((item, index) => (
        <li key={itemKey(item)} className="flex min-h-14 items-center gap-2 rounded-lg border border-border bg-card px-3 py-1.5">
          <div className="min-w-0 flex-1">{renderItem(item, index)}</div>
          <Button type="button" variant="ghost" size="icon" className="size-11 sm:size-11" disabled={index === 0} aria-label={t("settings.form.moveUp", { name: itemName(item) })} onClick={() => onChange(moveItem(items, index, -1))}>
            <ChevronUp className="size-4" aria-hidden />
          </Button>
          <Button type="button" variant="ghost" size="icon" className="size-11 sm:size-11" disabled={index === items.length - 1} aria-label={t("settings.form.moveDown", { name: itemName(item) })} onClick={() => onChange(moveItem(items, index, 1))}>
            <ChevronDown className="size-4" aria-hidden />
          </Button>
        </li>
      ))}
    </ol>
  );
}
