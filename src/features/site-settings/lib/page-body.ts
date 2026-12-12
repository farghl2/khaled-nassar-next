import type { JSONContent } from "@tiptap/core";
import type { PageBlockDto } from "@/shared/contracts/pages.contract";
import { inlineFromRuns, runsFromInline } from "@/shared/lib/rich-text-runs";

type Runs = ReturnType<typeof runsFromInline>;

const nonEmpty = (runs: Runs) => runs.filter((run) => run.text !== "");

/** A list item's text: its paragraphs joined (nested lists are flattened by the editor's schema). */
function itemRuns(item: JSONContent): Runs {
  return nonEmpty((item.content ?? []).flatMap((child) => (child.type === "paragraph" ? runsFromInline(child.content) : [])));
}

/** Blocks → the editor's document; an empty body is one empty paragraph to type in. */
export function pageDocumentFrom(blocks: readonly PageBlockDto[]): JSONContent {
  const content = blocks.map((block): JSONContent => {
    switch (block.type) {
      case "paragraph":
        return { type: "paragraph", content: inlineFromRuns(block.content) };
      case "heading":
        return { type: "heading", attrs: { level: block.level }, content: inlineFromRuns(block.content) };
      case "list":
        return { type: block.ordered ? "orderedList" : "bulletList", content: block.items.map((item) => ({ type: "listItem", content: [{ type: "paragraph", content: inlineFromRuns(item) }] })) };
      case "quote":
        return { type: "blockquote", content: [{ type: "paragraph", content: inlineFromRuns(block.content) }] };
    }
  });
  return { type: "doc", content: content.length > 0 ? content : [{ type: "paragraph" }] };
}

/** The editor's document → blocks (spec 08 §2.9 allow-list); empty paragraphs, headings and items are dropped. */
export function pageBlocksFrom(document: JSONContent): PageBlockDto[] {
  return (document.content ?? []).flatMap((node): PageBlockDto[] => {
    switch (node.type) {
      case "paragraph": {
        const content = nonEmpty(runsFromInline(node.content));
        return content.length ? [{ type: "paragraph", content }] : [];
      }
      case "heading": {
        const content = nonEmpty(runsFromInline(node.content));
        const level = node.attrs?.level === 3 ? 3 : 2;
        return content.length ? [{ type: "heading", level, content }] : [];
      }
      case "bulletList":
      case "orderedList": {
        const items = (node.content ?? []).map(itemRuns).filter((runs) => runs.length > 0);
        return items.length ? [{ type: "list", ordered: node.type === "orderedList", items }] : [];
      }
      case "blockquote": {
        const content = nonEmpty((node.content ?? []).flatMap((child) => (child.type === "paragraph" ? runsFromInline(child.content) : [])));
        return content.length ? [{ type: "quote", content }] : [];
      }
      default:
        return [];
    }
  });
}

/** "editorial-policy" from a title typed in Latin letters; Arabic-only titles give "" (the slug is typed then). */
export function suggestSlug(title: string): string {
  return title
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[^a-z0-9\s-]/g, "")
    .trim()
    .replace(/[\s-]+/g, "-")
    .slice(0, 80)
    .replace(/-+$/, "");
}
