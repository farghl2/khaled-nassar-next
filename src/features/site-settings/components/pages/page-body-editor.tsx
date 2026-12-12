"use client";

import { useState, type ReactNode } from "react";
import { EditorContent, useEditor, useEditorState, type Editor } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import { Bold, Heading2, Heading3, Italic, Link2, List, ListOrdered, Quote, Unlink } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Button } from "@/shared/components/ui/button";
import { Input } from "@/shared/components/ui/input";
import type { PageBlockDto } from "@/shared/contracts/pages.contract";
import { isBioLink } from "../../lib/about";
import { pageBlocksFrom, pageDocumentFrom } from "../../lib/page-body";

type Props = { id: string; language: "ar" | "en"; label: string; value: readonly PageBlockDto[]; onChange: (blocks: PageBlockDto[]) => void; invalid?: boolean };

/**
 * A static page's body for one language (spec 08 §2.9): paragraphs, H2 and H3 headings, lists and
 * quotes with bold, italic and links. Anything else pasted in is dropped by the editor's schema.
 */
export function PageBodyEditor({ id, language, label, value, onChange, invalid }: Props) {
  const editor = useEditor({
    extensions: [
      StarterKit.configure({
        heading: { levels: [2, 3] },
        code: false,
        codeBlock: false,
        horizontalRule: false,
        strike: false,
        underline: false,
        link: { openOnClick: false, autolink: true, defaultProtocol: "https", isAllowedUri: isBioLink, HTMLAttributes: { rel: "noopener noreferrer nofollow", target: null } },
      }),
    ],
    content: pageDocumentFrom(value),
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
        class:
          "min-h-64 rounded-b-md border border-t-0 border-input bg-background px-3 py-2 text-base leading-relaxed outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50 [&_a]:text-primary [&_a]:underline [&_blockquote]:border-s-4 [&_blockquote]:ps-3 [&_h2]:mt-4 [&_h2]:text-xl [&_h2]:font-bold [&_h3]:mt-3 [&_h3]:text-lg [&_h3]:font-bold [&_ol]:list-decimal [&_ol]:ps-6 [&_p+p]:mt-3 [&_ul]:list-disc [&_ul]:ps-6",
      },
    },
    onUpdate: ({ editor: current }) => onChange(pageBlocksFrom(current.getJSON())),
  });
  if (!editor) return <div className="min-h-[18.5rem] rounded-md border border-input bg-muted" aria-hidden />;
  return (
    <div className="flex flex-col">
      <PageToolbar editor={editor} />
      <EditorContent editor={editor} />
    </div>
  );
}

function PageToolbar({ editor }: { editor: Editor }) {
  const { t } = useTranslation();
  const state = useEditorState({
    editor,
    selector: ({ editor: current }) => ({
      h2: current.isActive("heading", { level: 2 }),
      h3: current.isActive("heading", { level: 3 }),
      bullet: current.isActive("bulletList"),
      ordered: current.isActive("orderedList"),
      quote: current.isActive("blockquote"),
      bold: current.isActive("bold"),
      italic: current.isActive("italic"),
      link: current.isActive("link"),
      href: (current.getAttributes("link").href as string | undefined) ?? "",
    }),
  });
  const [linking, setLinking] = useState(false);
  const [href, setHref] = useState("");
  const valid = isBioLink(href.trim());
  const button = (label: string, active: boolean, icon: ReactNode, run: () => void) => (
    <Button type="button" variant={active ? "secondary" : "ghost"} size="icon" className="size-11 sm:size-11" aria-label={label} aria-pressed={active} title={label} onMouseDown={(event) => event.preventDefault()} onClick={run}>
      {icon}
    </Button>
  );
  const applyLink = () => {
    if (!valid) return;
    editor.chain().focus().extendMarkRange("link").setLink({ href: href.trim() }).run();
    setLinking(false);
  };
  const chain = () => editor.chain().focus();
  return (
    <div role="toolbar" aria-label={t("settings.pages.toolbar")} className="flex flex-wrap items-center gap-0.5 rounded-t-md border border-input bg-muted/50 p-1">
      {button(t("settings.pages.heading2"), state.h2, <Heading2 className="size-4" aria-hidden />, () => chain().toggleHeading({ level: 2 }).run())}
      {button(t("settings.pages.heading3"), state.h3, <Heading3 className="size-4" aria-hidden />, () => chain().toggleHeading({ level: 3 }).run())}
      {button(t("settings.pages.bulletList"), state.bullet, <List className="size-4" aria-hidden />, () => chain().toggleBulletList().run())}
      {button(t("settings.pages.orderedList"), state.ordered, <ListOrdered className="size-4" aria-hidden />, () => chain().toggleOrderedList().run())}
      {button(t("settings.pages.quote"), state.quote, <Quote className="size-4" aria-hidden />, () => chain().toggleBlockquote().run())}
      {button(t("settings.about.bold"), state.bold, <Bold className="size-4" aria-hidden />, () => chain().toggleBold().run())}
      {button(t("settings.about.italic"), state.italic, <Italic className="size-4" aria-hidden />, () => chain().toggleItalic().run())}
      {button(t("settings.about.link"), state.link || linking, <Link2 className="size-4" aria-hidden />, () => {
        setHref(state.href);
        setLinking((open) => !open);
      })}
      {state.link ? button(t("settings.about.removeLink"), false, <Unlink className="size-4" aria-hidden />, () => chain().extendMarkRange("link").unsetLink().run()) : null}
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
