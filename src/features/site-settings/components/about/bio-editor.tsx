"use client";

import { useState } from "react";
import type { JSONContent } from "@tiptap/core";
import { EditorContent, useEditor, useEditorState, type Editor } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import { Bold, Italic, Link2, Unlink } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Button } from "@/shared/components/ui/button";
import { Input } from "@/shared/components/ui/input";
import type { AboutBioParagraph } from "@/shared/contracts/site-settings.contract";
import { inlineFromRuns, runsFromInline } from "@/shared/lib/rich-text-runs";
import { isBioLink } from "../../lib/about";

/** Paragraphs → the editor's document; an empty bio is one empty paragraph to type in. */
function documentFrom(paragraphs: readonly AboutBioParagraph[]): JSONContent {
  const content = paragraphs.map((paragraph) => ({ type: "paragraph", content: inlineFromRuns(paragraph.content) }));
  return { type: "doc", content: content.length > 0 ? content : [{ type: "paragraph" }] };
}

/** The editor's document → paragraphs; empty paragraphs are dropped. */
export function paragraphsFrom(document: JSONContent): AboutBioParagraph[] {
  return (document.content ?? []).flatMap((node) => {
    const content = runsFromInline(node.content).filter((run) => run.text !== "");
    return content.length > 0 ? [{ type: "paragraph" as const, content }] : [];
  });
}

/**
 * The long bio for one language (spec 08 §2.9): paragraphs with bold, italic and links, nothing else.
 * Headings, lists and pasted formatting are dropped by the editor's schema.
 */
export function BioEditor({ id, language, label, value, onChange, invalid }: { id: string; language: "ar" | "en"; label: string; value: readonly AboutBioParagraph[]; onChange: (paragraphs: AboutBioParagraph[]) => void; invalid?: boolean }) {
  const editor = useEditor({
    extensions: [
      StarterKit.configure({
        heading: false,
        blockquote: false,
        bulletList: false,
        orderedList: false,
        listItem: false,
        listKeymap: false,
        code: false,
        codeBlock: false,
        horizontalRule: false,
        strike: false,
        underline: false,
        link: { openOnClick: false, autolink: true, defaultProtocol: "https", isAllowedUri: isBioLink, HTMLAttributes: { rel: "noopener noreferrer nofollow", target: null } },
      }),
    ],
    content: documentFrom(value),
    immediatelyRender: false,
    editorProps: {
      attributes: {
        id,
        role: "textbox",
        "aria-multiline": "true",
        "aria-label": label,
        "aria-invalid": invalid ? "true" : "false",
        dir: language === "ar" ? "rtl" : "ltr",
        lang: language,
        class: "min-h-32 rounded-b-md border border-t-0 border-input bg-background px-3 py-2 text-base leading-relaxed outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50 [&_a]:text-primary [&_a]:underline [&_p+p]:mt-3",
      },
    },
    onUpdate: ({ editor: current }) => onChange(paragraphsFrom(current.getJSON())),
  });
  if (!editor) return <div className="min-h-[10.5rem] rounded-md border border-input bg-muted" aria-hidden />;
  return (
    <div className="flex flex-col">
      <BioToolbar editor={editor} />
      <EditorContent editor={editor} />
    </div>
  );
}

function BioToolbar({ editor }: { editor: Editor }) {
  const { t } = useTranslation();
  const state = useEditorState({
    editor,
    selector: ({ editor: current }) => ({ bold: current.isActive("bold"), italic: current.isActive("italic"), link: current.isActive("link"), href: (current.getAttributes("link").href as string | undefined) ?? "" }),
  });
  const [linking, setLinking] = useState(false);
  const [href, setHref] = useState("");
  const valid = isBioLink(href.trim());
  const button = (label: string, active: boolean, icon: React.ReactNode, run: () => void) => (
    <Button type="button" variant={active ? "secondary" : "ghost"} size="icon" className="size-11 sm:size-11" aria-label={label} aria-pressed={active} title={label} onMouseDown={(event) => event.preventDefault()} onClick={run}>
      {icon}
    </Button>
  );
  const applyLink = () => {
    if (!valid) return;
    editor.chain().focus().extendMarkRange("link").setLink({ href: href.trim() }).run();
    setLinking(false);
  };
  return (
    <div role="toolbar" aria-label={t("settings.about.bioToolbar")} className="flex flex-wrap items-center gap-0.5 rounded-t-md border border-input bg-muted/50 p-1">
      {button(t("settings.about.bold"), state.bold, <Bold className="size-4" aria-hidden />, () => editor.chain().focus().toggleBold().run())}
      {button(t("settings.about.italic"), state.italic, <Italic className="size-4" aria-hidden />, () => editor.chain().focus().toggleItalic().run())}
      {button(t("settings.about.link"), state.link || linking, <Link2 className="size-4" aria-hidden />, () => {
        setHref(state.href);
        setLinking((open) => !open);
      })}
      {state.link ? button(t("settings.about.removeLink"), false, <Unlink className="size-4" aria-hidden />, () => editor.chain().focus().extendMarkRange("link").unsetLink().run()) : null}
      {linking ? (
        <div className="flex w-full items-center gap-2 p-1">
          <Input
            dir="ltr"
            inputMode="url"
            className="min-h-11 flex-1"
            aria-label={t("settings.about.linkPrompt")}
            placeholder="https://"
            value={href}
            aria-invalid={href !== "" && !valid}
            onChange={(event) => setHref(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter") {
                event.preventDefault();
                applyLink();
              }
              if (event.key === "Escape") setLinking(false);
            }}
          />
          <Button type="button" className="min-h-11" disabled={!valid} onClick={applyLink}>
            {t("settings.about.link")}
          </Button>
        </div>
      ) : null}
    </div>
  );
}
