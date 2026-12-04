import { KeyQuestion } from "../../domain/key-question";
import { StoryFile } from "../../domain/story-file";
import { TimelineEvent } from "../../domain/timeline-event";
import { GetPublicStoryFile, ListActiveStoryFiles, ListPublicStoryFiles, ListStoryFileSitemapEntries } from "../public.use-cases";
import { publishedArticle } from "./fakes/in-memory-story-files";
import { storyFilesKit, type StoryFilesKit } from "./story-files-test-kit";

async function file(kit: StoryFilesKit, id: string, options: { status?: "draft" | "active" | "closed"; en?: boolean; eventDay?: string } = {}) {
  const created = StoryFile.create({
    id,
    nameAr: `ملف ${id}`,
    whereAr: "وين وصلنا",
    ...(options.en ? { nameEn: `File ${id}`, whereEn: "Where things stand" } : {}),
    slug: `file-${id}`,
    imageId: `m-${id}`,
    createdBy: "u",
    now: kit.clock.now(),
  });
  if (options.status !== "draft") created.makePublic(kit.clock.now());
  if (options.status === "closed") created.close(kit.clock.now());
  await kit.files.save(created);
  if (options.eventDay) {
    await kit.events.save(TimelineEvent.createManual({ id: `e-${id}`, storyFileId: id, eventDate: options.eventDay, textAr: "حدث", sourceAr: "مصدر", position: 1, createdBy: "u", now: kit.clock.now() }));
  }
  return created;
}

describe("public story file reads (spec 05 §4)", () => {
  it("lists active files newest update first and closed files below; a file without entries in the language isn't listed", async () => {
    const kit = storyFilesKit();
    await file(kit, "old", { eventDay: "2026-11-20" });
    kit.clock.advance(60 * 60 * 1000);
    await file(kit, "new", { eventDay: "2026-12-03" });
    await file(kit, "closed", { status: "closed", eventDay: "2026-12-01" });
    await file(kit, "empty");
    await file(kit, "draft", { status: "draft", eventDay: "2026-12-03" });
    const list = new ListPublicStoryFiles(kit.files, kit.reader, kit.media);

    const ar = await list.execute({ language: "ar" });
    expect(ar.active.map((card) => card.id)).toEqual(["new", "old"]);
    expect(ar.closed.map((card) => card.id)).toEqual(["closed"]);
    expect(ar.active[0]).toMatchObject({ slug: "file-new", name: "ملف new", where: "وين وصلنا", updates: 1, image: { id: "m-new" } });
    // Manual events here are Arabic only, and no file is complete in English.
    expect(await list.execute({ language: "en" })).toMatchObject({ active: [], closed: [] });
    expect((await new ListActiveStoryFiles(kit.files, kit.reader, kit.media).execute({ language: "ar", limit: 1 })).map((card) => card.id)).toEqual(["new"]);
    expect((await new ListStoryFileSitemapEntries(kit.files, kit.reader).execute({ language: "ar" })).map((entry) => entry.slug).sort()).toEqual(["file-closed", "file-new", "file-old"]);
  });

  it("gives the live page with questions shown in the language, and redirect, not-in-language and missing results", async () => {
    const kit = storyFilesKit();
    await file(kit, "f1", { en: true, eventDay: "2026-12-02" });
    await file(kit, "draft", { status: "draft" });
    kit.articles.articles.set("a-1", publishedArticle("a-1", ["ar"]));
    await kit.questions.save(KeyQuestion.create({ id: "q-1", storyFileId: "f1", supportingArticleId: "a-1", questionAr: "شنو صار؟", answerAr: "هذا اللي صار بالضبط في القضية لين اليوم.", existingCount: 0, now: kit.clock.now() }));
    await kit.redirects.add("old-slug", "file-f1");
    const get = new GetPublicStoryFile(kit.files, kit.questions, kit.reader, kit.media, kit.redirects);

    const live = await get.execute({ slug: "file-f1", language: "ar" });
    expect(live.kind).toBe("live");
    if (live.kind !== "live") return;
    expect(live.file).toMatchObject({ name: "ملف f1", status: "active", updates: { count: 1 }, listedInOtherLanguage: false });
    expect(live.file.questions).toEqual([expect.objectContaining({ question: "شنو صار؟", articleSlug: "article-a-1" })]);
    expect(live.file.timeline).toEqual([expect.objectContaining({ day: "2026-12-02", line: "حدث", sourceName: "مصدر" })]);

    expect(await get.execute({ slug: "file-f1", language: "en" })).toEqual({ kind: "not_in_language" });
    expect(await get.execute({ slug: "old-slug", language: "ar" })).toEqual({ kind: "redirect", to: "/ar/files/file-f1" });
    expect(await get.execute({ slug: "file-draft", language: "ar" })).toEqual({ kind: "missing" });
    expect(await get.execute({ slug: "nothing", language: "ar" })).toEqual({ kind: "missing" });
  });
});
