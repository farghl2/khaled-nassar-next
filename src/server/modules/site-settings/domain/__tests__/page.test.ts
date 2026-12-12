import { readdirSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { assertPageBlocks, BUILT_IN_PAGE_SLUGS, isPageLink, missingForPublish, Page, type PageBlock, type PageContent } from "../page";
import { RESERVED_PAGE_SLUGS } from "../page-slugs";

const now = new Date("2026-12-12T10:00:00Z");
const later = new Date("2026-12-13T10:00:00Z");
const text = (value: string): PageBlock[] => [{ type: "paragraph", content: [{ text: value }] }];
const complete: PageContent = { titleAr: "سياسة", titleEn: "Policy", bodyAr: text("نص"), bodyEn: text("Text") };

function custom(slug = "my-page") {
  return Page.createCustom({ id: "p1", titleAr: "صفحة", titleEn: "Page", slug, createdBy: "u1", now });
}

describe("Page", () => {
  it("starts as a draft with nothing published", () => {
    const page = custom();
    expect(page.props.status).toBe("draft");
    expect(page.props.published).toBeNull();
    expect(page.isPublic).toBe(false);
    expect(page.hasUnpublishedChanges).toBe(true);
  });

  it("refuses a slug outside the slug rules", () => {
    expect(() => custom("My Page")).toThrow(expect.objectContaining({ code: "PAGE_SLUG_INVALID" }));
  });

  it("publishes only with both titles and both bodies", () => {
    const page = custom();
    page.updateDraft({ bodyAr: text("نص") }, "u1", now);
    expect(() => page.publish("u1", now)).toThrow(expect.objectContaining({ code: "PAGE_INCOMPLETE", fieldErrors: { bodyEn: ["required"] } }));
    page.updateDraft({ bodyEn: text("Text") }, "u1", now);
    page.publish("u1", now);
    expect(page.isPublic).toBe(true);
    expect(page.props.contentUpdatedAt).toEqual(now);
    expect(page.hasUnpublishedChanges).toBe(false);
  });

  it("keeps readers on the published copy while the draft changes", () => {
    const page = custom();
    page.updateDraft(complete, "u1", now);
    page.publish("u1", now);
    page.updateDraft({ titleEn: "New title" }, "u1", later);
    expect(page.props.published?.titleEn).toBe("Policy");
    expect(page.hasUnpublishedChanges).toBe(true);
  });

  it("moves Last updated only when the published content changed", () => {
    const page = custom();
    page.updateDraft(complete, "u1", now);
    page.publish("u1", now);
    page.publish("u1", later);
    expect(page.props.contentUpdatedAt).toEqual(now);
    page.updateDraft({ titleEn: "Changed" }, "u1", later);
    page.publish("u1", later);
    expect(page.props.contentUpdatedAt).toEqual(later);
  });

  it("applies a slug change at the next publish and returns the old slug", () => {
    const page = custom("old-slug");
    page.updateDraft(complete, "u1", now);
    page.publish("u1", now);
    page.updateDraft({ slug: "new-slug" }, "u1", later);
    expect(page.props.published?.slug).toBe("old-slug");
    expect(page.publish("u1", later).previousSlug).toBe("old-slug");
    expect(page.props.published?.slug).toBe("new-slug");
  });

  it("never changes a built-in page's slug", () => {
    const page = Page.seedBuiltIn({ id: "p2", kind: "privacy", content: complete, now });
    expect(page.props.slug).toBe("privacy");
    expect(() => page.updateDraft({ slug: "other" }, "u1", now)).toThrow(expect.objectContaining({ code: "PAGE_SLUG_INVALID" }));
  });

  it("refuses to unpublish or delete a required page", () => {
    const page = Page.seedBuiltIn({ id: "p2", kind: "editorial", content: complete, now });
    page.publish("u1", now);
    expect(page.props.isRequired).toBe(true);
    expect(() => page.unpublish("u1", now)).toThrow(expect.objectContaining({ code: "PAGE_REQUIRED" }));
    expect(() => page.delete("u1", now)).toThrow(expect.objectContaining({ code: "PAGE_REQUIRED" }));
  });

  it("unpublishes a custom page and keeps the snapshot", () => {
    const page = custom();
    page.updateDraft(complete, "u1", now);
    page.publish("u1", now);
    page.unpublish("u1", later);
    expect(page.props.status).toBe("unpublished");
    expect(page.isPublic).toBe(false);
    expect(page.props.published?.titleEn).toBe("Policy");
  });

  it("restores a revision and publishes it again when the page is public", () => {
    const page = custom();
    page.updateDraft(complete, "u1", now);
    page.publish("u1", now);
    const good = page.snapshot();
    page.updateDraft({ titleEn: "Bad" }, "u1", later);
    page.publish("u1", later);
    expect(page.restoreRevision(good, "u1", later).republished).toBe(true);
    expect(page.props.published?.titleEn).toBe("Policy");
  });

  it("deletes softly", () => {
    const page = custom();
    page.delete("u1", now);
    expect(page.isLive).toBe(false);
  });
});

describe("page body rules", () => {
  it("allows paragraphs, headings, lists and quotes only", () => {
    expect(() => assertPageBlocks("bodyAr", [{ type: "heading" }, { type: "paragraph" }].map((block) => ({ ...block, level: 2, content: [] })))).not.toThrow();
    expect(() => assertPageBlocks("bodyEn", [{ type: "table" }])).toThrow(expect.objectContaining({ code: "PAGE_BLOCK_NOT_ALLOWED", fieldErrors: { bodyEn: ["block"] } }));
  });

  it("allows https, mailto and site paths as links", () => {
    expect(isPageLink("https://example.com")).toBe(true);
    expect(isPageLink("mailto:me@example.com")).toBe(true);
    expect(isPageLink("/ar/privacy")).toBe(true);
    expect(isPageLink("http://example.com")).toBe(false);
    expect(isPageLink("//evil.example")).toBe(false);
    expect(isPageLink("javascript:alert(1)")).toBe(false);
    expect(() => assertPageBlocks("bodyAr", [{ type: "paragraph", content: [{ text: "x", link: "http://x.com" }] } as PageBlock])).toThrow(
      expect.objectContaining({ fieldErrors: { bodyAr: ["link"] } }),
    );
  });

  it("lists what is missing before publishing", () => {
    expect(missingForPublish({ titleAr: " ", titleEn: "T", bodyAr: [{ type: "paragraph", content: [{ text: "  " }] }], bodyEn: text("x") })).toEqual(["titleAr", "bodyAr"]);
  });
});

describe("page slugs", () => {
  it("reserves every route folder of the public site", () => {
    const folders = readdirSync(join(process.cwd(), "app/(site)/[language]"), { withFileTypes: true })
      .filter((entry) => entry.isDirectory() && !entry.name.startsWith("[") && !entry.name.includes("."))
      .map((entry) => entry.name);
    for (const folder of folders) expect(RESERVED_PAGE_SLUGS, folder).toContain(folder);
  });

  it("gives built-in pages slugs that aren't reserved", () => {
    for (const slug of Object.values(BUILT_IN_PAGE_SLUGS)) expect(RESERVED_PAGE_SLUGS).not.toContain(slug);
  });
});
