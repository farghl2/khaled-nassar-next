import type { RevisionDto } from "@/shared/contracts/public-articles.contract";
import { plainText } from "./rich-text";

export type DiffPart = { kind: "same" | "added" | "removed"; text: string };

const MAX_CELLS = 16_000_000;

/** Word-level difference between two texts (longest common subsequence), for "compare two versions" (A-ART-05). */
export function wordDiff(before: string, after: string): DiffPart[] {
  const a = before.split(/(\s+)/).filter(Boolean);
  const b = after.split(/(\s+)/).filter(Boolean);
  if ((a.length + 1) * (b.length + 1) > MAX_CELLS) {
    return [{ kind: "removed", text: before }, { kind: "added", text: after }];
  }
  const width = b.length + 1;
  const table = new Int32Array((a.length + 1) * width);
  for (let i = a.length - 1; i >= 0; i -= 1) {
    for (let j = b.length - 1; j >= 0; j -= 1) {
      table[i * width + j] = a[i] === b[j] ? table[(i + 1) * width + j + 1]! + 1 : Math.max(table[(i + 1) * width + j]!, table[i * width + j + 1]!);
    }
  }
  const parts: DiffPart[] = [];
  const push = (kind: DiffPart["kind"], text: string) => {
    const last = parts.at(-1);
    if (last?.kind === kind) last.text += text;
    else parts.push({ kind, text });
  };
  let i = 0;
  let j = 0;
  while (i < a.length && j < b.length) {
    if (a[i] === b[j]) {
      push("same", a[i]!);
      i += 1;
      j += 1;
    } else if (table[(i + 1) * width + j]! >= table[i * width + j + 1]!) {
      push("removed", a[i++]!);
    } else {
      push("added", b[j++]!);
    }
  }
  while (i < a.length) push("removed", a[i++]!);
  while (j < b.length) push("added", b[j++]!);
  return parts;
}

/** A version as plain text, one line per field and block, in reading order. */
export function revisionText(revision: RevisionDto): string {
  const s = revision.snapshot;
  const blocks = s.body.map((block) => {
    if ("content" in block) return plainText(block.content);
    if (block.type === "list") return block.items.map(plainText).join("\n");
    if (block.type === "pull_quote") return block.text;
    if (block.type === "table") return [block.head, ...block.rows].map((row) => row.join(" | ")).join("\n");
    if (block.type === "video") return block.url;
    return "caption" in block && block.caption ? block.caption : `[${block.type}]`;
  });
  return [s.title, s.subheadline ?? "", ...s.whatHappened.map((point) => `• ${point}`), ...blocks, ...s.sources.map((src) => `${src.description} ${src.url ?? ""}`)].filter(Boolean).join("\n");
}
