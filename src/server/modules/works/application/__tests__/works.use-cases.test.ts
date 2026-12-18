import { describe, expect, it } from "vitest";
import { PermissionDeniedError } from "@/server/platform/errors/application-errors";
import { OrderMismatchError, WorkNotFoundError } from "../../domain/works-errors";
import { ListAboutWorks, ListPublicReviews, ListPublicWorks } from "../public-works.use-cases";
import { CreateWork, DeleteWork, GetWork, ListWorks, ReorderWorks, UpdateWork, type WorksDeps } from "../works.use-cases";
import { actorWith, seedReview, seedWork, workFields, worksKit, type WorksKit } from "./works-test-kit";

const editor = actorWith(["worksEdit"]);
const writer = actorWith(["draft"]);
const deps = (kit: WorksKit): WorksDeps => kit;

describe("CreateWork (A-WORK-01)", () => {
  it("puts the new work on top, records its cover and refreshes the site", async () => {
    const kit = worksKit();
    const older = await seedWork(kit);
    kit.media.addCover("cover-1");
    const view = await new CreateWork(deps(kit)).execute(editor, workFields({ coverMediaId: "cover-1", isFeatured: true }));
    expect(view).toMatchObject({ position: 0, isFeatured: true, cover: { id: "cover-1" }, linkedReviews: 0 });
    expect(older.props.position).toBe(1);
    expect(kit.media.usage).toEqual([{ workId: view.id, mediaIds: ["cover-1"] }]);
    expect(kit.refresh.calls).toBe(1);
    expect(kit.audit.actions()).toEqual(["work_created"]);
  });

  it("refuses a cover the media module can't use", async () => {
    const kit = worksKit();
    await expect(new CreateWork(deps(kit)).execute(editor, workFields({ coverMediaId: "missing" }))).rejects.toMatchObject({ code: "MEDIA_NOT_FOUND" });
    expect(kit.works.rows.size).toBe(0);
  });

  it("needs worksEdit", async () => {
    await expect(new CreateWork(deps(worksKit())).execute(writer, workFields())).rejects.toThrow(PermissionDeniedError);
  });
});

describe("ListWorks, GetWork", () => {
  it("lists by position with covers and review counts", async () => {
    const kit = worksKit();
    kit.media.addCover("cover-1");
    const first = await seedWork(kit, { coverMediaId: "cover-1" });
    const second = await seedWork(kit);
    await seedReview(kit, { workId: first.id });
    const list = await new ListWorks(deps(kit)).execute(editor);
    expect(list.map((work) => [work.id, work.linkedReviews, work.cover?.id ?? null])).toEqual([
      [first.id, 1, "cover-1"],
      [second.id, 0, null],
    ]);
    expect((await new GetWork(deps(kit)).execute(editor, { id: first.id })).linkedReviews).toBe(1);
    await expect(new GetWork(deps(kit)).execute(editor, { id: "nope" })).rejects.toThrow(WorkNotFoundError);
    await expect(new ListWorks(deps(kit)).execute(writer)).rejects.toThrow(PermissionDeniedError);
  });
});

describe("UpdateWork", () => {
  it("saves the form and records a changed cover", async () => {
    const kit = worksKit();
    const work = await seedWork(kit);
    kit.media.addCover("cover-2");
    const view = await new UpdateWork(deps(kit)).execute(editor, { id: work.id, fields: workFields({ title: { ar: "عنوان آخر" }, coverMediaId: "cover-2" }) });
    expect(view.title.ar).toBe("عنوان آخر");
    expect(kit.media.usage).toEqual([{ workId: work.id, mediaIds: ["cover-2"] }]);
    await new UpdateWork(deps(kit)).execute(editor, { id: work.id, fields: workFields({ coverMediaId: null }) });
    expect(kit.media.usage.at(-1)?.mediaIds).toEqual([]);
  });

  it("flips the list's switches without the form", async () => {
    const kit = worksKit();
    const work = await seedWork(kit);
    const view = await new UpdateWork(deps(kit)).execute(editor, { id: work.id, flags: { isVisible: false } });
    expect(view.isVisible).toBe(false);
    expect(kit.media.usage).toEqual([]);
    expect(kit.audit.entries.at(-1)?.details).toEqual({ isVisible: false });
  });
});

describe("ReorderWorks", () => {
  it("saves the new order", async () => {
    const kit = worksKit();
    const a = await seedWork(kit);
    const b = await seedWork(kit);
    await new ReorderWorks(deps(kit)).execute(editor, { ids: [b.id, a.id] });
    expect((await kit.works.listAll()).map((work) => work.id)).toEqual([b.id, a.id]);
  });

  it("refuses a missing, extra or repeated id", async () => {
    const kit = worksKit();
    const a = await seedWork(kit);
    const b = await seedWork(kit);
    const reorder = new ReorderWorks(deps(kit));
    await expect(reorder.execute(editor, { ids: [a.id] })).rejects.toThrow(OrderMismatchError);
    await expect(reorder.execute(editor, { ids: [a.id, b.id, "x"] })).rejects.toThrow(OrderMismatchError);
    await expect(reorder.execute(editor, { ids: [a.id, a.id] })).rejects.toThrow(OrderMismatchError);
  });
});

describe("DeleteWork", () => {
  it("keeps reviews without their book link and says how many", async () => {
    const kit = worksKit();
    const work = await seedWork(kit);
    const review = await seedReview(kit, { workId: work.id });
    expect(await new DeleteWork(deps(kit)).execute(editor, { id: work.id })).toEqual({ unlinkedReviews: 1 });
    expect(kit.works.rows.size).toBe(0);
    expect(review.props.workId).toBeNull();
    expect(kit.media.usage).toEqual([{ workId: work.id, mediaIds: [] }]);
  });
});

describe("Public works and reviews (R-WORK-01, R-WORK-02)", () => {
  it("shows visible works, featured first, then position, with filters", async () => {
    const kit = worksKit();
    const plain = await seedWork(kit, { kinds: ["proofreading"] });
    const english = await seedWork(kit, { bookLanguage: "en", title: { en: "Letters" }, author: { en: "Sarah" }, kinds: ["fact_checking"] });
    const featured = await seedWork(kit, { isFeatured: true });
    await seedWork(kit, { isVisible: false });
    const list = new ListPublicWorks(kit.works, kit.media);
    const all = await list.execute({ language: "en" });
    expect(all.works.map((work) => work.id)).toEqual([featured.id, plain.id, english.id]);
    expect(all.total).toBe(3);
    expect(all.works[1]?.title).toEqual({ text: "ذاكرة الملح", language: "ar" });
    const filtered = await list.execute({ language: "ar", kind: "fact_checking", bookLanguage: "en" });
    expect(filtered).toMatchObject({ works: [{ id: english.id, roles: ["contributor"] }], total: 3 });
  });

  it("gives About up to 6 featured works, or the first visible ones when none is featured", async () => {
    const kit = worksKit();
    for (let i = 0; i < 7; i++) await seedWork(kit);
    const about = new ListAboutWorks(kit.works, kit.media);
    expect(await about.execute({ language: "ar" })).toMatchObject({ total: 7 });
    expect((await about.execute({ language: "ar" })).works).toHaveLength(6);
    kit.media.addCover("c");
    const star = await seedWork(kit, { isFeatured: true, coverMediaId: "c" });
    const featured = await about.execute({ language: "en" });
    expect(featured.works.map((work) => work.id)).toEqual([star.id]);
    expect(featured.works[0]?.cover).toEqual({ url: "https://media.example/c.jpg", width: 800, height: 1200, alt: "ذاكرة الملح" });
  });

  it("never shows hidden reviews; the pinned one first; book links only to visible works", async () => {
    const kit = worksKit();
    const shown = await seedWork(kit);
    const hidden = await seedWork(kit, { isVisible: false });
    const first = await seedReview(kit, { workId: hidden.id }, { visible: true });
    const pinned = await seedReview(kit, { workId: shown.id }, { visible: true, pinned: true });
    await seedReview(kit, { hasPermission: false });
    const reviews = await new ListPublicReviews(kit.reviews, kit.works).execute({ language: "ar" });
    expect(reviews.map((review) => review.id)).toEqual([pinned.id, first.id]);
    expect(reviews[0]?.work).toEqual({ id: shown.id, title: { text: "ذاكرة الملح", language: "ar" } });
    expect(reviews[1]?.work).toBeNull();
    expect(await new ListPublicReviews(kit.reviews, kit.works).execute({ language: "ar", limit: 1 })).toHaveLength(1);
  });
});
