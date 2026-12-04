import { activeFilesWarnings, StoryFile } from "../story-file";
import {
  StoryFileNotDeletableError,
  StoryFileNotReadyError,
  StoryFileSlugInvalidError,
  StoryFileStatusConflictError,
} from "../story-file-errors";

const now = new Date("2026-12-04T10:00:00Z");
const later = new Date("2026-12-04T11:00:00Z");

const draft = (overrides: Partial<Parameters<typeof StoryFile.create>[0]> = {}) =>
  StoryFile.create({ id: "f-1", nameAr: "قانون الإعلام الجديد", createdBy: "u-1", now, ...overrides });

const ready = () => draft({ slug: "media-law", imageId: "m-1", whereAr: "المجلس أقر القانون في المداولة الأولى." });

describe("StoryFile (spec 05 §3.1)", () => {
  it("starts as a draft with trimmed text, empty text as null and no summary date", () => {
    const file = draft({ nameAr: "  قانون   الإعلام  ", nameEn: "  ", descriptionAr: "" });

    expect(file.props.status).toBe("draft");
    expect(file.props.nameAr).toBe("قانون الإعلام");
    expect(file.props.nameEn).toBeNull();
    expect(file.props.descriptionAr).toBeNull();
    expect(file.props.whereUpdatedAt).toBeNull();
    expect(file.props.slug).toBeNull();
  });

  it("dates the summary when one is given at creation", () => {
    expect(draft({ whereAr: "وين وصلنا" }).props.whereUpdatedAt).toEqual(now);
  });

  it("needs at least one name", () => {
    expect(() => draft({ nameAr: null })).toThrow(expect.objectContaining({ code: "VALIDATION_FAILED", fieldErrors: { nameAr: ["required"] } }));
  });

  it("needs the name in a language before its summary or description", () => {
    expect(() => draft({ whereEn: "Where things stand" })).toThrow(expect.objectContaining({ fieldErrors: { nameEn: ["required"] } }));
    expect(() => draft({ descriptionEn: "About" })).toThrow(expect.objectContaining({ fieldErrors: { nameEn: ["required"] } }));
  });

  it.each([
    ["nameAr", "ق"],
    ["nameEn", "x".repeat(81)],
    ["descriptionAr", "ق".repeat(301)],
    ["whereAr", "ق".repeat(601)],
  ] as const)("refuses %s with a bad length", (field, value) => {
    expect(() => draft({ nameEn: "Media law", [field]: value })).toThrow(expect.objectContaining({ fieldErrors: { [field]: ["length"] } }));
  });

  it("refuses a bad slug", () => {
    expect(() => draft({ slug: "Media Law" })).toThrow(StoryFileSlugInvalidError);
  });

  it("moves the summary date only when a summary's value changes", () => {
    const file = draft({ whereAr: "وين وصلنا" });

    file.update({ nameEn: "Media law", whereAr: "  وين   وصلنا " }, later);
    expect(file.props.whereUpdatedAt).toEqual(now);

    file.update({ whereEn: "Where things stand" }, later);
    expect(file.props.whereUpdatedAt).toEqual(later);
  });

  it("is complete in a language with a name and a summary", () => {
    const file = ready();
    expect(file.isComplete("ar")).toBe(true);
    expect(file.isComplete("en")).toBe(false);
  });

  it("lists every missing item before it can go public", () => {
    const file = draft();
    expect(file.missingForPublic()).toEqual(["slug", "image", "language"]);
    expect(() => file.makePublic(later)).toThrow(expect.objectContaining({ code: "STORY_FILE_NOT_READY", meta: { missing: ["slug", "image", "language"] } }));
    expect(() => file.makePublic(later)).toThrow(StoryFileNotReadyError);
  });

  it("goes public once, and keeps the first activation date", () => {
    const file = ready();
    file.makePublic(later);

    expect(file.props.status).toBe("active");
    expect(file.props.activatedAt).toEqual(later);
    expect(() => file.makePublic(later)).toThrow(StoryFileStatusConflictError);
  });

  it("closes and reopens, and refuses the wrong transitions", () => {
    const file = ready();
    expect(() => file.close(later)).toThrow(StoryFileStatusConflictError);
    expect(() => file.reopen(later)).toThrow(StoryFileStatusConflictError);

    file.makePublic(now);
    file.close(later);
    expect(file.props.status).toBe("closed");
    expect(file.props.closedAt).toEqual(later);
    expect(() => file.close(later)).toThrow(StoryFileStatusConflictError);

    file.reopen(later);
    expect(file.props.status).toBe("active");
    expect(file.props.closedAt).toBeNull();
    expect(file.props.activatedAt).toEqual(now);
  });

  it("keeps a public file complete and with an image", () => {
    const file = ready();
    file.makePublic(now);

    expect(() => file.update({ imageId: null }, later)).toThrow(expect.objectContaining({ fieldErrors: { imageId: ["required"] } }));
    expect(() => file.update({ whereAr: null }, later)).toThrow(expect.objectContaining({ code: "VALIDATION_FAILED" }));
  });

  it("can be deleted only as a draft that was never public", () => {
    expect(() => draft().assertDeletable()).not.toThrow();

    const file = ready();
    file.makePublic(now);
    expect(() => file.assertDeletable()).toThrow(StoryFileNotDeletableError);
    file.close(later);
    expect(() => file.assertDeletable()).toThrow(StoryFileNotDeletableError);
  });

  it("changes its slug and reports the old one", () => {
    const file = ready();
    expect(file.changeSlug("new-media-law", later)).toEqual({ from: "media-law", to: "new-media-law" });
    expect(() => file.changeSlug("-bad", later)).toThrow(StoryFileSlugInvalidError);
  });

  it("warns above 6 active files", () => {
    expect(activeFilesWarnings(6)).toEqual([]);
    expect(activeFilesWarnings(7)).toEqual(["MANY_ACTIVE_FILES"]);
  });

  it("records and clears a failed refresh", () => {
    const file = ready();
    file.markRefreshFailed(later);
    expect(file.props.refreshFailedAt).toEqual(later);
    file.clearRefreshFailed();
    expect(file.props.refreshFailedAt).toBeNull();
  });
});
