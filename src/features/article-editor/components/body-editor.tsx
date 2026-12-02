"use client";

import { useState } from "react";
import { useTranslation } from "react-i18next";
import { emptyBlock, type AddableBlock } from "../lib/rich-text";
import type { BodyBlockDto, EditorSlots } from "../types/article-editor.types";
import { AddBlockMenu } from "./add-block-menu";
import { BodyBlockCard } from "./body-block-card";

interface BodyEditorProps extends EditorSlots {
  blocks: BodyBlockDto[];
  readOnly: boolean;
  wordCount: number;
  onChange: (blocks: BodyBlockDto[]) => void;
}

/**
 * The article body as a list of blocks (spec 03 §2.1). Text blocks are plain text until Tiptap is
 * installed; this component is the only place that changes when it is.
 */
export function BodyEditor({ blocks, readOnly, wordCount, onChange, renderMediaPicker }: BodyEditorProps) {
  const { t } = useTranslation();
  const [picking, setPicking] = useState(false);

  const add = (type: AddableBlock) => (type === "image" ? setPicking(true) : onChange([...blocks, emptyBlock(type)]));
  const replace = (index: number, block: BodyBlockDto) => onChange(blocks.map((item, i) => (i === index ? block : item)));
  const move = (index: number, delta: -1 | 1) => {
    const target = index + delta;
    if (target < 0 || target >= blocks.length) return;
    const next = [...blocks];
    [next[index], next[target]] = [next[target]!, next[index]!];
    onChange(next);
  };

  return (
    <section className="flex flex-col gap-3" aria-labelledby="body-title">
      <div className="flex items-baseline justify-between">
        <h2 id="body-title" className="text-sm font-semibold">{t("editor.fields.body")}</h2>
        <span className="text-xs text-muted-foreground">{t("editor.words", { count: wordCount })}</span>
      </div>
      {blocks.length === 0 ? <p className="rounded-lg border border-dashed border-border p-4 text-sm text-muted-foreground">{t("editor.hints.emptyBody")}</p> : null}
      {blocks.map((block, index) => (
        <BodyBlockCard
          key={index}
          block={block}
          index={index}
          readOnly={readOnly}
          onChange={(next) => replace(index, next)}
          onMove={(delta) => move(index, delta)}
          onRemove={() => onChange(blocks.filter((_, i) => i !== index))}
        />
      ))}
      {!readOnly ? <AddBlockMenu onAdd={add} /> : null}
      {renderMediaPicker({
        open: picking,
        onOpenChange: setPicking,
        onSelect: (item) => {
          setPicking(false);
          onChange([...blocks, emptyBlock("image", item.id)]);
        },
      })}
    </section>
  );
}
