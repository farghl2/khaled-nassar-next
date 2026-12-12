import type { JSONContent } from "@tiptap/core";
import type { InlineRunDto } from "@/shared/contracts/article-blocks.contract";

/**
 * Tiptap inline content ⇄ our inline runs (spec 03 §2.1), shared by the article body editor and the
 * About page's bio editor (spec 08 §2.9). Runs keep bold, italic and links only; a hard line break is a
 * "\n" in the run's text.
 */

type Mark = NonNullable<InlineRunDto["marks"]>[number];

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
