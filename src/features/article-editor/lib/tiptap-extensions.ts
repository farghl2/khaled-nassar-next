import { Extension, mergeAttributes, Node, type AnyExtension } from "@tiptap/core";
import { Plugin } from "@tiptap/pm/state";
import { Decoration, DecorationSet } from "@tiptap/pm/view";
import { ReactNodeViewRenderer, type ReactNodeViewProps } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import type { ComponentType } from "react";

const LINK_PROTOCOLS = /^(https?:|mailto:)/i;

/** A quote with an optional source (the `cite` of a quote block). */
const Quote = Node.create({
  name: "blockquote",
  group: "block",
  content: "paragraph+",
  defining: true,
  addAttributes: () => ({ cite: { default: null, parseHTML: (element) => element.getAttribute("cite") } }),
  parseHTML: () => [{ tag: "blockquote" }],
  renderHTML: ({ HTMLAttributes }) => ["blockquote", mergeAttributes(HTMLAttributes, { class: "border-s-4 border-border ps-3" }), 0],
});

/** "Why it matters" and "My take": one paragraph of text with a label (R-ART-02). */
const callout = (view: ComponentType<ReactNodeViewProps>) =>
  Node.create({
    name: "callout",
    group: "block",
    content: "inline*",
    defining: true,
    addAttributes: () => ({ kind: { default: "why_it_matters", parseHTML: (element) => element.getAttribute("data-callout") } }),
    parseHTML: () => [{ tag: "div[data-callout]" }],
    renderHTML: ({ node, HTMLAttributes }) => ["div", mergeAttributes(HTMLAttributes, { "data-callout": node.attrs.kind }), 0],
    addNodeView: () => ReactNodeViewRenderer(view),
  });

/** Image, gallery, video, pull quote and table: the whole block is one attribute, edited by its own fields. */
const bodyAtom = (view: ComponentType<ReactNodeViewProps>) =>
  Node.create({
    name: "bodyAtom",
    group: "block",
    atom: true,
    selectable: true,
    draggable: false,
    addAttributes: () => ({ block: { default: null, rendered: false } }),
    // Never created from pasted HTML: only the block menu adds these.
    parseHTML: () => [],
    renderHTML: ({ HTMLAttributes }) => ["div", mergeAttributes(HTMLAttributes, { "data-body-atom": "" })],
    addNodeView: () => ReactNodeViewRenderer(view),
  });

/** Gives each text block the id `body.N`, so a field error can scroll to it. Atoms set their own ids. */
const BlockIds = Extension.create({
  name: "blockIds",
  addProseMirrorPlugins: () => [
    new Plugin({
      props: {
        decorations: (state) => {
          const decorations: Decoration[] = [];
          state.doc.forEach((node, offset, index) => {
            if (node.type.name !== "bodyAtom") decorations.push(Decoration.node(offset, offset + node.nodeSize, { id: `body.${index}` }));
          });
          return DecorationSet.create(state.doc, decorations);
        },
      },
    }),
  ],
});

/**
 * The body editor's schema (spec 03 §2.1): only what the block list can hold. Anything else pasted from
 * Word or a web page (fonts, colours, underline, code, images) is dropped by the schema itself.
 */
export function bodyExtensions(views: { callout: ComponentType<ReactNodeViewProps>; atom: ComponentType<ReactNodeViewProps> }): AnyExtension[] {
  return [
    StarterKit.configure({
      heading: { levels: [2, 3] },
      blockquote: false,
      code: false,
      codeBlock: false,
      horizontalRule: false,
      strike: false,
      underline: false,
      link: {
        openOnClick: false,
        autolink: true,
        defaultProtocol: "https",
        isAllowedUri: (url) => LINK_PROTOCOLS.test(url),
        HTMLAttributes: { rel: "noopener noreferrer nofollow", target: null },
      },
    }),
    Quote,
    callout(views.callout),
    bodyAtom(views.atom),
    BlockIds,
  ];
}
