"use client";

import { NodeViewContent, NodeViewWrapper, type ReactNodeViewProps } from "@tiptap/react";
import { useTranslation } from "react-i18next";
import { cn } from "@/shared/utils/cn";
import { BodyBlockCard, type AtomBlockDto } from "./body-block-card";

/** "Why it matters" and "My take" inside the editor: labelled, and "My take" looks the most different (R-ART-02). */
export function CalloutView({ node }: ReactNodeViewProps) {
  const { t } = useTranslation();
  const kind = node.attrs.kind === "my_take" ? "my_take" : "why_it_matters";
  return (
    <NodeViewWrapper className={cn("my-3 flex flex-col gap-1 rounded-lg border p-3", kind === "my_take" ? "border-accent bg-accent-soft" : "border-primary bg-primary-soft")}>
      <span contentEditable={false} className="select-none text-xs font-semibold text-muted-foreground">{t(`editor.blocks.${kind}.label`)}</span>
      <NodeViewContent className="min-h-6" />
    </NodeViewWrapper>
  );
}

/** Image, gallery, video, pull quote and table: their own fields, moved and removed as one block. */
export function AtomView({ node, editor, getPos, updateAttributes, deleteNode }: ReactNodeViewProps) {
  const block = node.attrs.block as AtomBlockDto | null;
  const position = getPos();
  if (!block || position === undefined) return <NodeViewWrapper />;
  const index = editor.state.doc.resolve(position).index(0);

  const move = (delta: -1 | 1) => {
    const { doc } = editor.state;
    const neighbour = doc.maybeChild(index + delta);
    if (!neighbour) return;
    const target = delta === -1 ? position - neighbour.nodeSize : position + neighbour.nodeSize;
    editor.chain().command(({ tr }) => {
      tr.delete(position, position + node.nodeSize).insert(target, node);
      return true;
    }).run();
  };

  return (
    <NodeViewWrapper className="my-3" contentEditable={false}>
      <BodyBlockCard block={block} index={index} readOnly={!editor.isEditable} onChange={(next) => updateAttributes({ block: next })} onMove={move} onRemove={deleteNode} />
    </NodeViewWrapper>
  );
}
