"use client";

import { ArrowDown, ArrowUp, GripVertical, Link2, Trash2, X } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Button } from "@/shared/components/ui/button";
import { cn } from "@/shared/utils/cn";
import { ITEM_LIMITS, isUnfinished, type EditableItem } from "../lib/brief-items";
import type { BriefLanguage } from "../services/brief.service";
import { CountedField } from "./counted-field";

interface BriefItemCardProps {
  item: EditableItem;
  index: number;
  total: number;
  language: BriefLanguage;
  disabled: boolean;
  dragging: boolean;
  onChange: (item: EditableItem) => void;
  onMove: (to: number) => void;
  onRemove: () => void;
  onLinkArticle: () => void;
  onDragStart: () => void;
  onDragEnd: () => void;
  onDropHere: () => void;
}

/**
 * One brief item (spec 06 §8.2): its number, the linked article, "What happened", "Why it matters" and
 * "My take" with counters. Reorder by dragging the handle on desktop, or with the up and down buttons
 * (always there, and the only way on phones and for the keyboard).
 */
export function BriefItemCard(props: BriefItemCardProps) {
  const { item, index, total, language, disabled, dragging } = props;
  const { t } = useTranslation();
  const dir = language === "ar" ? "rtl" : "ltr";
  const id = `brief-item-${item.key}`;
  const set = (patch: Partial<EditableItem>) => props.onChange({ ...item, ...patch });

  return (
    <li
      className={cn("rounded-xl border border-border bg-card p-4 transition-opacity", dragging && "opacity-50")}
      onDragOver={(event) => event.preventDefault()}
      onDrop={(event) => {
        event.preventDefault();
        props.onDropHere();
      }}
      aria-labelledby={`${id}-title`}
    >
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <span
          draggable={!disabled}
          onDragStart={(event) => {
            event.dataTransfer.setData("text/plain", item.key);
            event.dataTransfer.effectAllowed = "move";
            props.onDragStart();
          }}
          onDragEnd={props.onDragEnd}
          className="hidden cursor-grab items-center text-muted-foreground active:cursor-grabbing sm:inline-flex"
          aria-hidden
          title={t("briefEditor.items.drag")}
        >
          <GripVertical className="size-5" />
        </span>
        <h3 id={`${id}-title`} className="flex items-center gap-2 font-semibold">
          <span className="inline-flex size-7 items-center justify-center rounded-full bg-primary-soft text-sm text-primary tabular-nums">{index + 1}</span>
          {t("briefEditor.items.title", { position: index + 1 })}
        </h3>
        {isUnfinished(item) ? <span className="rounded-full bg-warning-soft px-2 py-0.5 text-xs font-semibold text-warning">{t("briefEditor.items.unfinished")}</span> : null}
        <div className="ms-auto flex items-center gap-1">
          <Button type="button" variant="ghost" size="icon" disabled={disabled || index === 0} onClick={() => props.onMove(index - 1)} aria-label={t("briefEditor.items.moveUp", { position: index + 1 })}>
            <ArrowUp className="size-4" aria-hidden />
          </Button>
          <Button type="button" variant="ghost" size="icon" disabled={disabled || index === total - 1} onClick={() => props.onMove(index + 1)} aria-label={t("briefEditor.items.moveDown", { position: index + 1 })}>
            <ArrowDown className="size-4" aria-hidden />
          </Button>
          <Button type="button" variant="ghost" size="icon" disabled={disabled} onClick={props.onRemove} aria-label={t("briefEditor.items.remove", { position: index + 1 })}>
            <Trash2 className="size-4" aria-hidden />
          </Button>
        </div>
      </div>

      <div className="mb-3">
        {item.articleId ? (
          <div className="flex items-center gap-2 rounded-lg bg-muted p-2 ps-3 text-sm">
            <Link2 className="size-4 shrink-0 text-muted-foreground" aria-hidden />
            <span className="min-w-0 flex-1 font-medium" dir="auto">{item.articleTitle ?? t("briefEditor.items.linkedArticle")}</span>
            <Button type="button" variant="ghost" size="icon" disabled={disabled} onClick={() => set({ articleId: null, articleTitle: null })} aria-label={t("briefEditor.items.unlink")}>
              <X className="size-4" aria-hidden />
            </Button>
          </div>
        ) : (
          <Button type="button" variant="outline" className="min-h-11" disabled={disabled} onClick={props.onLinkArticle}>
            <Link2 className="size-4" aria-hidden />
            {t("briefEditor.items.linkArticle")}
          </Button>
        )}
      </div>

      <div className="flex flex-col gap-3">
        <CountedField id={`${id}-what`} dir={dir} label={t("briefEditor.items.whatHappened")} hint={t("briefEditor.items.whatHappenedHint")} value={item.whatHappened} max={ITEM_LIMITS.whatHappened} disabled={disabled} onChange={(whatHappened) => set({ whatHappened })} />
        <CountedField id={`${id}-why`} dir={dir} label={t("briefEditor.items.whyItMatters")} hint={t("briefEditor.items.whyItMattersHint")} value={item.whyItMatters} max={ITEM_LIMITS.whyItMatters} disabled={disabled} onChange={(whyItMatters) => set({ whyItMatters })} />
        <CountedField id={`${id}-take`} dir={dir} optional label={t("briefEditor.items.myTake")} hint={t("briefEditor.items.myTakeHint")} value={item.myTake} max={ITEM_LIMITS.myTake} disabled={disabled} onChange={(myTake) => set({ myTake })} />
      </div>
    </li>
  );
}
