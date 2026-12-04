"use client";

import { EditorContent, useEditor, type Editor } from "@tiptap/react";
import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { emptyBlock, type AddableBlock } from "../lib/rich-text";
import { blocksFromDoc, blocksFromWhatsApp, docFromBlocks, hasWhatsAppMarks } from "../lib/tiptap-blocks";
import { bodyExtensions } from "../lib/tiptap-extensions";
import type { BodyBlockDto, EditorSlots } from "../types/article-editor.types";
import { AddBlockMenu } from "./add-block-menu";
import { AtomView, CalloutView } from "./body-node-views";
import { FormatToolbar } from "./format-toolbar";

interface BodyEditorProps extends EditorSlots {
  blocks: BodyBlockDto[];
  readOnly: boolean;
  wordCount: number;
  dir: "rtl" | "ltr";
  onChange: (blocks: BodyBlockDto[]) => void;
}

const EXTENSIONS = bodyExtensions({ callout: CalloutView, atom: AtomView });
const EDITOR_CLASS =
  "min-h-40 rounded-md border border-input bg-background px-3 py-2 text-base leading-relaxed focus-visible:outline-2 focus-visible:outline-ring [&_a]:text-primary [&_a]:underline [&_h2]:mt-4 [&_h2]:text-xl [&_h2]:font-bold [&_h3]:mt-3 [&_h3]:text-lg [&_h3]:font-semibold [&_ol]:list-decimal [&_ol]:ps-6 [&_p]:my-2 [&_ul]:list-disc [&_ul]:ps-6";

/**
 * The article body (spec 03 §2.1), edited with Tiptap but stored as our block list: every change is
 * converted back to blocks before it reaches autosave. The text runs in the article's direction.
 * Pasted Word or web text keeps only what blocks can hold; WhatsApp's *bold* and _italic_ become marks.
 */
export function BodyEditor({ blocks, readOnly, wordCount, dir, onChange, renderMediaPicker }: BodyEditorProps) {
  const { t } = useTranslation();
  const [picking, setPicking] = useState(false);
  const emitted = useRef(JSON.stringify(blocks));
  const changeRef = useRef(onChange);
  const editorRef = useRef<Editor | null>(null);
  useEffect(() => {
    changeRef.current = onChange;
  }, [onChange]);

  const editor = useEditor({
    extensions: EXTENSIONS,
    content: docFromBlocks(blocks),
    editable: !readOnly,
    immediatelyRender: false,
    editorProps: {
      attributes: { id: "body", dir, role: "textbox", "aria-multiline": "true", "aria-labelledby": "body-title", class: EDITOR_CLASS },
      handlePaste: (_view, event) => {
        const html = event.clipboardData?.getData("text/html");
        const text = event.clipboardData?.getData("text/plain") ?? "";
        if (html || !hasWhatsAppMarks(text) || !editorRef.current) return false;
        editorRef.current.commands.insertContent(docFromBlocks(blocksFromWhatsApp(text)).content ?? []);
        return true;
      },
    },
    onUpdate: ({ editor: current }) => {
      const json = JSON.stringify(blocksFromDoc(current.getJSON()));
      if (json === emitted.current) return;
      emitted.current = json;
      changeRef.current(JSON.parse(json) as BodyBlockDto[]);
    },
  });

  useEffect(() => {
    editorRef.current = editor;
  }, [editor]);

  // A change from outside the editor (a restored backup, the latest version loaded) replaces the content.
  useEffect(() => {
    const json = JSON.stringify(blocks);
    if (!editor || json === emitted.current) return;
    emitted.current = json;
    editor.commands.setContent(docFromBlocks(blocks), { emitUpdate: false });
  }, [blocks, editor]);

  useEffect(() => {
    editor?.setEditable(!readOnly);
  }, [editor, readOnly]);

  /** New blocks go after the block the cursor is in, or at the end. */
  const insert = (block: BodyBlockDto) => {
    const node = docFromBlocks([block]).content?.[0];
    if (!editor || !node) return;
    const { selection, doc } = editor.state;
    const position = selection.$to.depth > 0 ? selection.$to.after(1) : Math.min(selection.to, doc.content.size);
    editor.chain().insertContentAt(position, node).focus(position + 1).run();
  };
  const add = (type: AddableBlock) => (type === "image" ? setPicking(true) : insert(emptyBlock(type)));

  return (
    <section className="flex min-w-0 flex-col gap-3" aria-labelledby="body-title">
      <div className="flex items-baseline justify-between">
        <h2 id="body-title" className="text-sm font-semibold">{t("editor.fields.body")}</h2>
        <span className="text-xs text-muted-foreground">{t("editor.words", { count: wordCount })}</span>
      </div>
      {editor && !readOnly ? <FormatToolbar editor={editor} /> : null}
      <EditorContent editor={editor} />
      {blocks.length === 0 && !readOnly ? <p className="text-sm text-muted-foreground">{t("editor.hints.emptyBody")}</p> : null}
      {!readOnly ? <AddBlockMenu onAdd={add} /> : null}
      {renderMediaPicker({
        open: picking,
        onOpenChange: setPicking,
        onSelect: (item) => {
          setPicking(false);
          insert(emptyBlock("image", item.id));
        },
      })}
    </section>
  );
}
