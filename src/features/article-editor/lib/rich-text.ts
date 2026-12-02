import type { BodyBlockDto, InlineRunDto } from "../types/article-editor.types";

/**
 * Until Tiptap is installed (spec 03 §2.1), text blocks are edited as plain text. Runs keep their marks
 * and links while the text is unchanged; an edited block becomes one plain run.
 */
export function plainText(runs: readonly InlineRunDto[]): string {
  return runs.map((run) => run.text).join("");
}

export function runsFromText(previous: readonly InlineRunDto[], text: string): InlineRunDto[] {
  if (plainText(previous) === text) return [...previous];
  return text ? [{ text }] : [];
}

export type AddableBlock = "paragraph" | "heading" | "list" | "quote" | "why_it_matters" | "my_take" | "image" | "video" | "pull_quote" | "table";

export const ADDABLE_BLOCKS: readonly AddableBlock[] = ["paragraph", "heading", "why_it_matters", "my_take", "image", "video", "pull_quote", "quote", "list", "table"];

export function emptyBlock(type: AddableBlock, mediaId?: string): BodyBlockDto {
  switch (type) {
    case "heading":
      return { type, level: 2, content: [] };
    case "list":
      return { type, ordered: false, items: [[]] };
    case "image":
      return { type, mediaId: mediaId ?? "" };
    case "video":
      return { type, url: "" };
    case "pull_quote":
      return { type, text: "" };
    case "table":
      return { type, head: [""], rows: [[""]] };
    default:
      return { type, content: [] };
  }
}

/** A table pasted from a spreadsheet: tab-separated lines; the first line is the header (A-LONG-02 rule). */
export function tableFromPaste(text: string): { head: string[]; rows: string[][] } {
  const lines = text.split(/\r?\n/).filter((line) => line.trim()).map((line) => line.split("\t"));
  return { head: lines[0] ?? [""], rows: lines.slice(1).length ? lines.slice(1) : [[""]] };
}

export function tableToText(head: readonly string[], rows: readonly string[][]): string {
  return [head, ...rows].map((row) => row.join("\t")).join("\n");
}
