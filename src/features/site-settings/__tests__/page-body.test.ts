import { describe, expect, it } from "vitest";
import type { PageBlockDto } from "@/shared/contracts/pages.contract";
import { pageBlocksFrom, pageDocumentFrom, suggestSlug } from "../lib/page-body";

const blocks: PageBlockDto[] = [
  { type: "heading", level: 2, content: [{ text: "Sources" }] },
  { type: "paragraph", content: [{ text: "We check " }, { text: "twice", marks: ["bold"] }] },
  { type: "list", ordered: false, items: [[{ text: "One" }], [{ text: "Two" }]] },
  { type: "quote", content: [{ text: "Facts first" }] },
  { type: "heading", level: 3, content: [{ text: "Links" }] },
];

describe("page body ↔ editor document", () => {
  it("round-trips every allowed block", () => {
    expect(pageBlocksFrom(pageDocumentFrom(blocks))).toEqual(blocks);
  });

  it("starts an empty body with one paragraph and drops empty blocks", () => {
    expect(pageDocumentFrom([])).toEqual({ type: "doc", content: [{ type: "paragraph" }] });
    expect(
      pageBlocksFrom({
        type: "doc",
        content: [{ type: "paragraph" }, { type: "heading", attrs: { level: 2 } }, { type: "bulletList", content: [{ type: "listItem", content: [{ type: "paragraph" }] }] }, { type: "image" }],
      }),
    ).toEqual([]);
  });
});

describe("suggestSlug", () => {
  it("makes a slug from a Latin title and nothing from an Arabic one", () => {
    expect(suggestSlug("  How We Work! ")).toBe("how-we-work");
    expect(suggestSlug("كيف نشتغل")).toBe("");
  });
});
