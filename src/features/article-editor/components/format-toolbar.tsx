"use client";

import type { Editor } from "@tiptap/react";
import { useEditorState } from "@tiptap/react";
import { Bold, Heading2, Heading3, Italic, Link2, List, ListOrdered, Quote } from "lucide-react";
import { useState, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { Button } from "@/shared/components/ui/button";
import { Input } from "@/shared/components/ui/input";
import { Popover, PopoverContent, PopoverTrigger } from "@/shared/components/ui/popover";

const LINK = /^(https?:\/\/|mailto:)\S+$/i;

/** Bold, italic, link, the two heading sizes, lists and quote: everything the block list can keep. */
export function FormatToolbar({ editor }: { editor: Editor }) {
  const { t } = useTranslation();
  const state = useEditorState({
    editor,
    selector: ({ editor: current }) => ({
      bold: current.isActive("bold"),
      italic: current.isActive("italic"),
      link: current.isActive("link"),
      h2: current.isActive("heading", { level: 2 }),
      h3: current.isActive("heading", { level: 3 }),
      bullet: current.isActive("bulletList"),
      ordered: current.isActive("orderedList"),
      quote: current.isActive("blockquote"),
      href: (current.getAttributes("link").href as string | undefined) ?? "",
    }),
  });

  const button = (label: string, active: boolean, icon: ReactNode, run: () => void) => (
    <Button type="button" variant={active ? "secondary" : "ghost"} size="icon" className="size-11 sm:size-9" aria-label={label} aria-pressed={active} title={label} onMouseDown={(event) => event.preventDefault()} onClick={run}>
      {icon}
    </Button>
  );
  const chain = () => editor.chain().focus();

  return (
    <div role="toolbar" aria-label={t("editor.format.label")} className="sticky top-0 z-10 flex flex-wrap gap-0.5 rounded-md border border-border bg-background p-1">
      {button(t("editor.format.bold"), state.bold, <Bold className="size-4" aria-hidden />, () => chain().toggleBold().run())}
      {button(t("editor.format.italic"), state.italic, <Italic className="size-4" aria-hidden />, () => chain().toggleItalic().run())}
      <LinkButton editor={editor} active={state.link} href={state.href} />
      {button(t("editor.format.heading2"), state.h2, <Heading2 className="size-4" aria-hidden />, () => chain().toggleHeading({ level: 2 }).run())}
      {button(t("editor.format.heading3"), state.h3, <Heading3 className="size-4" aria-hidden />, () => chain().toggleHeading({ level: 3 }).run())}
      {button(t("editor.format.bulletList"), state.bullet, <List className="size-4" aria-hidden />, () => chain().toggleBulletList().run())}
      {button(t("editor.format.orderedList"), state.ordered, <ListOrdered className="size-4" aria-hidden />, () => chain().toggleOrderedList().run())}
      {button(t("editor.format.quote"), state.quote, <Quote className="size-4" aria-hidden />, () => chain().toggleWrap("blockquote").run())}
    </div>
  );
}

function LinkButton({ editor, active, href }: { editor: Editor; active: boolean; href: string }) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const [value, setValue] = useState("");
  const valid = LINK.test(value.trim());
  const apply = () => {
    if (!valid) return;
    editor.chain().focus().extendMarkRange("link").setLink({ href: value.trim() }).run();
    setOpen(false);
  };

  return (
    <Popover
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        if (next) setValue(href);
      }}
    >
      <PopoverTrigger asChild>
        <Button type="button" variant={active ? "secondary" : "ghost"} size="icon" className="size-11 sm:size-9" aria-label={t("editor.format.link")} aria-pressed={active} title={t("editor.format.link")}>
          <Link2 className="size-4" aria-hidden />
        </Button>
      </PopoverTrigger>
      <PopoverContent align="start" className="flex w-80 flex-col gap-2">
        <label htmlFor="body-link" className="text-sm font-semibold">{t("editor.format.linkUrl")}</label>
        <Input
          id="body-link"
          dir="ltr"
          type="url"
          inputMode="url"
          placeholder="https://"
          value={value}
          aria-invalid={value !== "" && !valid}
          onChange={(event) => setValue(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === "Enter") {
              event.preventDefault();
              apply();
            }
          }}
        />
        <div className="flex justify-end gap-2">
          {active ? (
            <Button
              type="button"
              variant="ghost"
              className="min-h-11"
              onClick={() => {
                editor.chain().focus().extendMarkRange("link").unsetLink().run();
                setOpen(false);
              }}
            >
              {t("editor.format.removeLink")}
            </Button>
          ) : null}
          <Button type="button" className="min-h-11" disabled={!valid} onClick={apply}>
            {t("editor.format.applyLink")}
          </Button>
        </div>
      </PopoverContent>
    </Popover>
  );
}
