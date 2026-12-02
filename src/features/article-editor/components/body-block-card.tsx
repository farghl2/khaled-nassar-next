"use client";

import { ArrowDown, ArrowUp, Trash2 } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Button } from "@/shared/components/ui/button";
import { Input } from "@/shared/components/ui/input";
import { Textarea } from "@/shared/components/ui/textarea";
import { cn } from "@/shared/utils/cn";
import { plainText, runsFromText, tableFromPaste, tableToText } from "../lib/rich-text";
import type { BodyBlockDto } from "../types/article-editor.types";

interface BlockCardProps {
  block: BodyBlockDto;
  index: number;
  readOnly: boolean;
  onChange: (block: BodyBlockDto) => void;
  onMove: (delta: -1 | 1) => void;
  onRemove: () => void;
}

const LABELLED = new Set(["why_it_matters", "my_take"]);

/** One body block. Labelled blocks look different, and "My take" most of all (R-ART-02). */
export function BodyBlockCard({ block, index, readOnly, onChange, onMove, onRemove }: BlockCardProps) {
  const { t } = useTranslation();
  const id = `body.${index}`;
  const text = (value: string) => ({ id, dir: "auto" as const, readOnly, value, className: "min-h-11" });

  return (
    <div className={cn("flex flex-col gap-2 rounded-lg border p-3", block.type === "my_take" ? "border-accent bg-accent-soft" : LABELLED.has(block.type) ? "border-primary bg-primary-soft" : "border-border")}>
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-semibold text-muted-foreground">{t(`editor.blocks.${block.type}.label`)}</span>
        {!readOnly ? (
          <div className="flex gap-1">
            <Button type="button" variant="ghost" size="icon" className="size-11 sm:size-8" aria-label={t("editor.actions.moveUp")} onClick={() => onMove(-1)}>
              <ArrowUp className="size-4" aria-hidden />
            </Button>
            <Button type="button" variant="ghost" size="icon" className="size-11 sm:size-8" aria-label={t("editor.actions.moveDown")} onClick={() => onMove(1)}>
              <ArrowDown className="size-4" aria-hidden />
            </Button>
            <Button type="button" variant="ghost" size="icon" className="size-11 sm:size-8" aria-label={t("editor.actions.removeBlock")} onClick={onRemove}>
              <Trash2 className="size-4" aria-hidden />
            </Button>
          </div>
        ) : null}
      </div>
      {"content" in block ? (
        block.type === "paragraph" || block.type === "why_it_matters" || block.type === "my_take" || block.type === "quote" ? (
          <Textarea {...text(plainText(block.content))} rows={block.type === "paragraph" ? 4 : 3} aria-label={t(`editor.blocks.${block.type}.label`)} onChange={(e) => onChange({ ...block, content: runsFromText(block.content, e.target.value) })} />
        ) : (
          <Input {...text(plainText(block.content))} aria-label={t("editor.blocks.heading.label")} className="min-h-11 font-semibold" onChange={(e) => onChange({ ...block, content: runsFromText(block.content, e.target.value) })} />
        )
      ) : null}
      {block.type === "list" ? (
        <Textarea {...text(block.items.map(plainText).join("\n"))} rows={4} aria-label={t("editor.blocks.list.label")} onChange={(e) => onChange({ ...block, items: e.target.value.split("\n").map((line, i) => runsFromText(block.items[i] ?? [], line)) })} />
      ) : null}
      {block.type === "video" ? (
        <Input {...text(block.url)} dir="ltr" type="url" placeholder="https://www.youtube.com/watch?v=…" aria-label={t("editor.blocks.video.label")} onChange={(e) => onChange({ ...block, url: e.target.value })} />
      ) : null}
      {block.type === "pull_quote" ? (
        <div className="grid gap-2 sm:grid-cols-[2fr_1fr]">
          <Input {...text(block.text)} aria-label={t("editor.blocks.pull_quote.label")} onChange={(e) => onChange({ ...block, text: e.target.value })} />
          <Input {...text(block.by ?? "")} id={`${id}.by`} placeholder={t("editor.placeholders.quoteBy")} aria-label={t("editor.placeholders.quoteBy")} onChange={(e) => onChange({ ...block, by: e.target.value || undefined })} />
        </div>
      ) : null}
      {block.type === "table" ? (
        <Textarea {...text(tableToText(block.head, block.rows))} dir="auto" rows={5} className="font-mono text-sm" aria-label={t("editor.blocks.table.label")} placeholder={t("editor.blocks.table.help")} onChange={(e) => onChange({ ...block, ...tableFromPaste(e.target.value) })} />
      ) : null}
      {block.type === "image" || block.type === "gallery" ? (
        <Input {...text(block.caption ?? "")} id={`${id}.caption`} placeholder={t("editor.placeholders.caption")} aria-label={t("editor.placeholders.caption")} onChange={(e) => onChange({ ...block, caption: e.target.value || undefined })} />
      ) : null}
    </div>
  );
}
