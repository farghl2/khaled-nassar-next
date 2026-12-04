import type { JSONContent } from "@tiptap/core";
import type { BodyBlockDto, InlineRunDto } from "../types/article-editor.types";

/**
 * Tiptap's document ⇄ our block list (spec 03 §2.1). Tiptap is only the editing surface: the body is
 * stored and sent as blocks with inline runs, never as Tiptap JSON or HTML. Each top-level node is
 * exactly one block, so `body.N` field errors point at the Nth node.
 *
 * - paragraph, heading (2 or 3), bulletList / orderedList, blockquote (with a `cite` attribute)
 * - callout (attribute `kind`: why_it_matters or my_take) with inline content
 * - bodyAtom (attribute `block`): image, gallery, video, pull quote and table, edited by their own fields
 *
 * Inline content keeps bold, italic and links only; a hard line break is a "\n" in the run's text.
 */

type Mark = NonNullable<InlineRunDto["marks"]>[number];
export const ATOM_TYPES = ["image", "gallery", "video", "pull_quote", "table"] as const;
type AtomBlock = Extract<BodyBlockDto, { type: (typeof ATOM_TYPES)[number] }>;

const sameRun = (a: InlineRunDto, b: InlineRunDto) => (a.marks ?? []).join() === (b.marks ?? []).join() && a.link === b.link;

/** Inline nodes → runs; neighbours with the same marks and link are joined. */
export function runsFromInline(nodes: readonly JSONContent[] | undefined): InlineRunDto[] {
  const runs: InlineRunDto[] = [];
  for (const node of nodes ?? []) {
    const text = node.type === "hardBreak" ? "\n" : node.type === "text" ? (node.text ?? "") : "";
    if (!text) continue;
    const marks: Mark[] = [];
    let link: string | undefined;
    for (const mark of node.marks ?? []) {
      if (mark.type === "bold" || mark.type === "italic") marks.push(mark.type);
      if (mark.type === "link" && typeof mark.attrs?.href === "string") link = mark.attrs.href;
    }
    marks.sort();
    const run: InlineRunDto = { text, ...(marks.length ? { marks } : {}), ...(link ? { link } : {}) };
    const last = runs.at(-1);
    if (last && sameRun(last, run)) last.text += text;
    else runs.push(run);
  }
  return runs;
}

/** Runs → inline nodes; "\n" becomes a hard line break. */
export function inlineFromRuns(runs: readonly InlineRunDto[]): JSONContent[] {
  const nodes: JSONContent[] = [];
  for (const run of runs) {
    const marks = [...(run.marks ?? []).map((type) => ({ type })), ...(run.link ? [{ type: "link", attrs: { href: run.link } }] : [])];
    run.text.split("\n").forEach((part, index) => {
      if (index > 0) nodes.push({ type: "hardBreak" });
      if (part) nodes.push({ type: "text", text: part, ...(marks.length ? { marks } : {}) });
    });
  }
  return nodes;
}

/** All text blocks inside a node (list item, blockquote), joined by line breaks. */
function textOf(node: JSONContent): InlineRunDto[] {
  const parts = (node.content ?? []).filter((child) => child.type === "paragraph" || child.type === "heading").map((child) => runsFromInline(child.content));
  return parts.reduce<InlineRunDto[]>((all, part, index) => (index === 0 ? [...part] : [...all, { text: "\n" }, ...part]), []).filter((run) => run.text);
}

/** List items, with nested lists flattened into the same list. */
function listItems(list: JSONContent): InlineRunDto[][] {
  return (list.content ?? []).flatMap((item) => [
    textOf(item),
    ...(item.content ?? []).filter((child) => child.type === "bulletList" || child.type === "orderedList").flatMap(listItems),
  ]);
}

function isAtomBlock(value: unknown): value is AtomBlock {
  return typeof value === "object" && value !== null && (ATOM_TYPES as readonly string[]).includes((value as { type?: string }).type ?? "");
}

/** Tiptap document → blocks. Empty or blank paragraphs (a pressed Enter, Word's &nbsp; spacing) are dropped. */
export function blocksFromDoc(doc: JSONContent): BodyBlockDto[] {
  const blocks: BodyBlockDto[] = [];
  for (const node of doc.content ?? []) {
    switch (node.type) {
      case "paragraph": {
        const content = runsFromInline(node.content);
        if (content.some((run) => run.text.trim())) blocks.push({ type: "paragraph", content });
        break;
      }
      case "heading":
        blocks.push({ type: "heading", level: node.attrs?.level === 3 ? 3 : 2, content: runsFromInline(node.content) });
        break;
      case "bulletList":
      case "orderedList":
        blocks.push({ type: "list", ordered: node.type === "orderedList", items: listItems(node) });
        break;
      case "blockquote": {
        const cite = typeof node.attrs?.cite === "string" && node.attrs.cite ? node.attrs.cite : undefined;
        blocks.push({ type: "quote", content: textOf(node), ...(cite ? { cite } : {}) });
        break;
      }
      case "callout":
        blocks.push({ type: node.attrs?.kind === "my_take" ? "my_take" : "why_it_matters", content: runsFromInline(node.content) });
        break;
      case "bodyAtom":
        if (isAtomBlock(node.attrs?.block)) blocks.push(node.attrs.block);
        break;
      default:
        break;
    }
  }
  return blocks;
}

const paragraph = (runs: readonly InlineRunDto[]): JSONContent => ({ type: "paragraph", content: inlineFromRuns(runs) });

/** Blocks → Tiptap document. */
export function docFromBlocks(blocks: readonly BodyBlockDto[]): JSONContent {
  return {
    type: "doc",
    content: blocks.map((block): JSONContent => {
      switch (block.type) {
        case "paragraph":
          return paragraph(block.content);
        case "heading":
          return { type: "heading", attrs: { level: block.level }, content: inlineFromRuns(block.content) };
        case "list":
          return { type: block.ordered ? "orderedList" : "bulletList", content: block.items.map((item) => ({ type: "listItem", content: [paragraph(item)] })) };
        case "quote":
          return { type: "blockquote", attrs: { cite: block.cite ?? null }, content: [paragraph(block.content)] };
        case "why_it_matters":
        case "my_take":
          return { type: "callout", attrs: { kind: block.type }, content: inlineFromRuns(block.content) };
        default:
          return { type: "bodyAtom", attrs: { block } };
      }
    }),
  };
}

/**
 * Text pasted from WhatsApp keeps its own markers: *bold* and _italic_. Each line becomes a paragraph
 * and the markers become marks, so nothing arrives as stray asterisks.
 */
export function blocksFromWhatsApp(text: string): BodyBlockDto[] {
  return text
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => ({ type: "paragraph" as const, content: runsFromWhatsAppLine(line) }));
}

/** A marker only counts next to a non-letter, as in WhatsApp: snake_case and 2*3*4 stay as typed. */
const WHATSAPP_MARK = /(?<![\p{L}\p{N}])\*([^*\n]+)\*(?![\p{L}\p{N}])|(?<![\p{L}\p{N}])_([^_\n]+)_(?![\p{L}\p{N}])/gu;

function runsFromWhatsAppLine(line: string): InlineRunDto[] {
  const runs: InlineRunDto[] = [];
  let last = 0;
  for (const match of line.matchAll(WHATSAPP_MARK)) {
    const index = match.index ?? 0;
    if (index > last) runs.push({ text: line.slice(last, index) });
    runs.push(match[1] !== undefined ? { text: match[1], marks: ["bold"] } : { text: match[2] ?? "", marks: ["italic"] });
    last = index + match[0].length;
  }
  if (last < line.length) runs.push({ text: line.slice(last) });
  return runs;
}

/** True when plain text uses WhatsApp's *bold* or _italic_ markers. */
export function hasWhatsAppMarks(text: string): boolean {
  return new RegExp(WHATSAPP_MARK.source, "u").test(text);
}
