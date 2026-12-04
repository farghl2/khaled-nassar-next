import { describe, expect, it } from "vitest";
import { blocksFromDoc, blocksFromWhatsApp, docFromBlocks, hasWhatsAppMarks, inlineFromRuns, runsFromInline } from "../lib/tiptap-blocks";
import type { BodyBlockDto } from "../types/article-editor.types";

const MEDIA = "0b8c6a2e-5f8e-4c41-9a37-0e1f1b7d2c11";

const EVERY_BLOCK: BodyBlockDto[] = [
  { type: "paragraph", content: [{ text: "مجلس الأمة " }, { text: "يقر", marks: ["bold"] }, { text: " القانون", marks: ["bold", "italic"], link: "https://example.com/law" }] },
  { type: "heading", level: 3, content: [{ text: "What changes" }] },
  { type: "list", ordered: true, items: [[{ text: "one" }], [{ text: "two", marks: ["italic"] }]] },
  { type: "quote", content: [{ text: "line one\nline two" }], cite: "KUNA" },
  { type: "why_it_matters", content: [{ text: "Because licences" }] },
  { type: "my_take", content: [{ text: "رأيي" }] },
  { type: "image", mediaId: MEDIA, caption: "صورة" },
  { type: "gallery", mediaIds: [MEDIA, MEDIA] },
  { type: "video", url: "https://youtu.be/x" },
  { type: "pull_quote", text: "quote", by: "him" },
  { type: "table", head: ["a", "b"], rows: [["1", "2"]] },
];

describe("Tiptap document ⇄ blocks (spec 03 §2.1)", () => {
  it("round-trips every block type, marks, links and line breaks", () => {
    expect(blocksFromDoc(docFromBlocks(EVERY_BLOCK))).toEqual(EVERY_BLOCK);
  });

  it("maps each block to exactly one top-level node, so body.N errors point at the Nth node", () => {
    expect(docFromBlocks(EVERY_BLOCK).content?.map((node) => node.type)).toEqual([
      "paragraph", "heading", "orderedList", "blockquote", "callout", "callout", "bodyAtom", "bodyAtom", "bodyAtom", "bodyAtom", "bodyAtom",
    ]);
  });

  it("drops empty paragraphs and unknown nodes, and keeps only bold, italic and link marks", () => {
    const doc = {
      type: "doc",
      content: [
        { type: "paragraph" },
        { type: "paragraph", content: [{ type: "text", text: "\u00a0 " }] },
        { type: "paragraph", content: [{ type: "text", text: "x", marks: [{ type: "underline" }, { type: "strike" }, { type: "bold" }] }] },
        { type: "codeBlock", content: [{ type: "text", text: "code" }] },
        { type: "bodyAtom", attrs: { block: { type: "script" } } },
        { type: "heading", attrs: { level: 1 }, content: [{ type: "text", text: "h" }] },
      ],
    };
    expect(blocksFromDoc(doc)).toEqual([
      { type: "paragraph", content: [{ text: "x", marks: ["bold"] }] },
      { type: "heading", level: 2, content: [{ text: "h" }] },
    ]);
  });

  it("flattens nested lists and joins neighbouring runs with the same marks", () => {
    const item = (text: string, nested?: object) => ({ type: "listItem", content: [{ type: "paragraph", content: [{ type: "text", text }] }, ...(nested ? [nested] : [])] });
    const doc = { type: "doc", content: [{ type: "bulletList", content: [item("a", { type: "bulletList", content: [item("a.1")] }), item("b")] }] };
    expect(blocksFromDoc(doc)).toEqual([{ type: "list", ordered: false, items: [[{ text: "a" }], [{ text: "a.1" }], [{ text: "b" }]] }]);
    expect(runsFromInline([{ type: "text", text: "a", marks: [{ type: "bold" }] }, { type: "text", text: "b", marks: [{ type: "bold" }] }])).toEqual([{ text: "ab", marks: ["bold"] }]);
    expect(inlineFromRuns([{ text: "" }])).toEqual([]);
  });

  it("turns a quote without a cite and a blockquote with several paragraphs into one quote block", () => {
    const doc = { type: "doc", content: [{ type: "blockquote", attrs: { cite: null }, content: [{ type: "paragraph", content: [{ type: "text", text: "a" }] }, { type: "paragraph", content: [{ type: "text", text: "b" }] }] }] };
    expect(blocksFromDoc(doc)).toEqual([{ type: "quote", content: [{ text: "a" }, { text: "\n" }, { text: "b" }] }]);
  });
});

describe("WhatsApp paste", () => {
  it("turns *bold* and _italic_ into marks and each line into a paragraph", () => {
    expect(blocksFromWhatsApp("*عاجل:* إغلاق _جزئي_ للطريق\n\nحتى الخميس")).toEqual([
      { type: "paragraph", content: [{ text: "عاجل:", marks: ["bold"] }, { text: " إغلاق " }, { text: "جزئي", marks: ["italic"] }, { text: " للطريق" }] },
      { type: "paragraph", content: [{ text: "حتى الخميس" }] },
    ]);
  });

  it("leaves markers inside words alone", () => {
    expect(hasWhatsAppMarks("snake_case_name and 2*3*4")).toBe(false);
    expect(hasWhatsAppMarks("a *b* c")).toBe(true);
    expect(blocksFromWhatsApp("plain")).toEqual([{ type: "paragraph", content: [{ text: "plain" }] }]);
  });
});
