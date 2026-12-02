import { describe, expect, it } from "vitest";
import { normaliseTyped, suggestAlternative, toArticleSlug } from "../article-slug";
import { blockTexts, isAllowedVideoUrl, mediaIdsInBody, validateBody, type BodyBlock } from "../body-blocks";
import { applyPatch, countWords, cutOnWord, EMPTY_COPY, prefill, readingMinutes } from "../working-copy";

const text = (value: string) => [{ text: value }];

describe("article slugs (spec 03 §3.5)", () => {
  it("normalises what the journalist types", () => {
    expect(normaliseTyped("Kuwait Media_Law!")).toBe("kuwait-media-law");
    expect(normaliseTyped("--a  b--")).toBe("a-b-");
    expect(toArticleSlug("Kuwait Media Law!")).toBe("kuwait-media-law");
    expect(toArticleSlug("ring-road-")).toBe("ring-road");
  });

  it("refuses Arabic-only, 1 and 81 characters; accepts 2 and 80", () => {
    expect(() => toArticleSlug("قانون الإعلام")).toThrow(expect.objectContaining({ code: "ARTICLE_SLUG_INVALID" }));
    expect(() => toArticleSlug("a")).toThrow();
    expect(() => toArticleSlug("a".repeat(81))).toThrow();
    expect(toArticleSlug("ab")).toBe("ab");
    expect(toArticleSlug("a".repeat(80))).toHaveLength(80);
  });

  it("suggests -2, -3… within 80 characters", async () => {
    const taken = new Set(["media-law-2"]);
    expect(await suggestAlternative("media-law", async (slug) => taken.has(slug))).toBe("media-law-3");
    const long = "a".repeat(80);
    const suggestion = await suggestAlternative(long, async () => false);
    expect(suggestion).toHaveLength(80);
    expect(suggestion.endsWith("-2")).toBe(true);
  });

  it("gives up after 998 taken suggestions", async () => {
    await expect(suggestAlternative("x", async () => true)).rejects.toThrow();
  });
});

describe("body blocks (spec 03 §2.1, §3.5)", () => {
  const valid: BodyBlock[] = [
    { type: "paragraph", content: [{ text: "Hello ", marks: ["bold"] }, { text: "link", link: "https://kuna.net.kw" }] },
    { type: "heading", level: 2, content: text("Why now?") },
    { type: "list", ordered: true, items: [text("one"), text("two")] },
    { type: "quote", content: text("quoted"), cite: "Minister" },
    { type: "why_it_matters", content: text("because") },
    { type: "my_take", content: text("mine") },
    { type: "image", mediaId: "m-1", caption: "cap" },
    { type: "gallery", mediaIds: ["m-1", "m-2"] },
    { type: "video", url: "https://www.youtube.com/watch?v=x" },
    { type: "pull_quote", text: "pull", by: "her" },
    { type: "table", caption: "t", head: ["a"], rows: [["1"]] },
  ];

  it("accepts every launch block type", () => {
    expect(() => validateBody(valid)).not.toThrow();
  });

  it("refuses long-read blocks until spec 07", () => {
    const chapter = { type: "chapter", chapterId: "c" } as unknown as BodyBlock;
    expect(() => validateBody([chapter])).toThrow(expect.objectContaining({ fieldErrors: { "body.0": ["block_not_allowed"] } }));
  });

  it("allows only YouTube, X and Instagram videos over https", () => {
    expect(isAllowedVideoUrl("https://youtu.be/x")).toBe(true);
    expect(isAllowedVideoUrl("https://x.com/a/status/1")).toBe(true);
    expect(isAllowedVideoUrl("http://youtube.com/x")).toBe(false);
    expect(isAllowedVideoUrl("https://vimeo.com/1")).toBe(false);
    expect(isAllowedVideoUrl("not a url")).toBe(false);
    expect(() => validateBody([{ type: "video", url: "" }])).not.toThrow();
    expect(() => validateBody([{ type: "video", url: "https://vimeo.com/1" }])).toThrow(
      expect.objectContaining({ code: "ARTICLE_VIDEO_URL_NOT_ALLOWED" }),
    );
  });

  it("refuses javascript: links and bad sizes", () => {
    expect(() => validateBody([{ type: "paragraph", content: [{ text: "x", link: "javascript:alert(1)" }] }])).toThrow();
    expect(() => validateBody([{ type: "list", ordered: false, items: [[{ text: "x", link: "nope" }]] }])).toThrow();
    expect(() => validateBody([{ type: "list", ordered: false, items: [] }])).toThrow();
    expect(() => validateBody([{ type: "gallery", mediaIds: ["one"] }])).toThrow();
    expect(() => validateBody([{ type: "table", head: [], rows: [["1"]] }])).toThrow();
    expect(() => validateBody(Array.from({ length: 401 }, () => ({ type: "paragraph", content: text("x") }) as BodyBlock))).toThrow();
  });

  it("lists media ids once, and the plain texts", () => {
    expect(mediaIdsInBody(valid)).toEqual(["m-1", "m-2"]);
    expect(blockTexts(valid)).toContain("Hello link");
    expect(blockTexts(valid)).toContain("pull");
    expect(blockTexts([{ type: "video", url: "https://x.com/a" }])).toEqual([]);
  });
});

describe("working copy (spec 03 §3.5)", () => {
  it("trims, drops empty points and sources, nulls empty text", () => {
    const copy = applyPatch(EMPTY_COPY, {
      title: "  Title  ",
      subheadline: "  ",
      whatHappened: [" one ", "", "two"],
      sources: [{ description: " gazette ", url: " " }, { description: "", url: null }],
      metaTitle: "",
      metaDescription: " desc ",
    });
    expect(copy).toMatchObject({ title: "Title", subheadline: null, whatHappened: ["one", "two"], metaTitle: null, metaDescription: "desc" });
    expect(copy.sources).toEqual([{ description: "gazette", url: null }]);
  });

  it("refuses over-long fields with the field name", () => {
    expect(() => applyPatch(EMPTY_COPY, { title: "x".repeat(121) })).toThrow(expect.objectContaining({ fieldErrors: { title: ["too_long"] } }));
    expect(() => applyPatch(EMPTY_COPY, { whatHappened: ["a", "b", "c", "d", "e"] })).toThrow();
    expect(() => applyPatch(EMPTY_COPY, { whatHappened: ["x".repeat(241)] })).toThrow(
      expect.objectContaining({ fieldErrors: { "whatHappened.0": ["too_long"] } }),
    );
    expect(() => applyPatch(EMPTY_COPY, { sources: [{ description: "", url: "https://a.b" }] })).toThrow();
    expect(() => applyPatch(EMPTY_COPY, { sources: [{ description: "x".repeat(301), url: null }] })).toThrow();
    expect(() => applyPatch(EMPTY_COPY, { sources: [{ description: "d", url: "ftp://a" }] })).toThrow();
    expect(() => applyPatch(EMPTY_COPY, { sources: Array.from({ length: 31 }, () => ({ description: "d", url: null })) })).toThrow();
    expect(() => applyPatch(EMPTY_COPY, { subheadline: "x".repeat(201) })).toThrow();
    expect(() => applyPatch(EMPTY_COPY, { body: [{ type: "gallery", mediaIds: [] }] })).toThrow();
  });

  it("counts words and reading time per language", () => {
    const copy = applyPatch(EMPTY_COPY, { title: "one two", body: [{ type: "paragraph", content: text("three four five") }] });
    expect(countWords(copy)).toBe(5);
    expect(readingMinutes(5, "ar")).toBe(1);
    expect(readingMinutes(360, "ar")).toBe(2);
    expect(readingMinutes(460, "en")).toBe(2);
  });

  it("prefills meta fields, cut at 160 on a word boundary", () => {
    const long = `${"word ".repeat(40)}end`;
    const copy = applyPatch(EMPTY_COPY, { title: "T", whatHappened: [long] });
    expect(prefill(copy).metaTitle).toBe("T");
    expect(prefill(copy).metaDescription.length).toBeLessThanOrEqual(160);
    expect(prefill(copy).metaDescription.endsWith("word")).toBe(true);
    expect(cutOnWord("short", 160)).toBe("short");
    expect(cutOnWord("x".repeat(200), 160)).toHaveLength(160);
    expect(prefill(applyPatch(EMPTY_COPY, { subheadline: "sub" })).metaDescription).toBe("sub");
  });
});
