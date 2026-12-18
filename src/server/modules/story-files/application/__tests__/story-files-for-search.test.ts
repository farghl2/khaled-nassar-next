import { KeyQuestion } from "../../domain/key-question";
import { StoryFile } from "../../domain/story-file";
import { TimelineEvent } from "../../domain/timeline-event";
import { StoryFilesForSearch } from "../story-files-for-search";
import { publishedArticle } from "./fakes/in-memory-story-files";
import { storyFilesKit, type StoryFilesKit } from "./story-files-test-kit";

async function file(kit: StoryFilesKit, id: string, options: { status?: "draft" | "active" | "closed"; eventDay?: string } = {}) {
  const created = StoryFile.create({ id, nameAr: `ملف ${id}`, whereAr: "وين وصلنا اليوم", descriptionAr: "وصف الملف", slug: `file-${id}`, imageId: `m-${id}`, createdBy: "u", now: kit.clock.now() });
  if (options.status !== "draft") created.makePublic(kit.clock.now());
  if (options.status === "closed") created.close(kit.clock.now());
  await kit.files.save(created);
  if (options.eventDay) {
    await kit.events.save(TimelineEvent.createManual({ id: `e-${id}`, storyFileId: id, eventDate: options.eventDay, textAr: "حدث", sourceAr: "مصدر", position: 1, createdBy: "u", now: kit.clock.now() }));
  }
  return created;
}

const noChanges = { changedSince: async () => [] };

describe("StoryFilesForSearch (spec 09 §2.12)", () => {
  it("gives a listed file's name, where things stand, description and key questions in the language", async () => {
    const kit = storyFilesKit();
    await file(kit, "f1", { eventDay: "2026-12-02" });
    kit.articles.articles.set("a-1", publishedArticle("a-1", ["ar"]));
    await kit.questions.save(KeyQuestion.create({ id: "q-1", storyFileId: "f1", supportingArticleId: "a-1", questionAr: "شنو صار؟", answerAr: "هذا اللي صار بالضبط في القضية لين اليوم.", existingCount: 0, now: kit.clock.now() }));
    const search = new StoryFilesForSearch(kit.files, kit.reader, kit.questions, noChanges);

    const item = await search.get("f1", "ar");
    expect(item).toMatchObject({ sourceId: "f1", title: "ملف f1", summary: "وين وصلنا اليوم", path: "/ar/files/file-f1", imageMediaId: "m-f1", sectionId: null, articleType: null });
    expect(item?.bodyText).toContain("وصف الملف");
    expect(item?.bodyText).toContain("شنو صار؟");
    expect(await search.get("f1", "en")).toBeNull();
  });

  it("leaves out drafts, files not listed in the language and unknown ids", async () => {
    const kit = storyFilesKit();
    await file(kit, "draft", { status: "draft", eventDay: "2026-12-02" });
    await file(kit, "empty");
    const search = new StoryFilesForSearch(kit.files, kit.reader, kit.questions, noChanges);
    expect(await search.get("draft", "ar")).toBeNull();
    expect(await search.get("empty", "ar")).toBeNull();
    expect(await search.get("missing", "ar")).toBeNull();
  });

  it("lists public files in id order and suggests active ones, newest first", async () => {
    const kit = storyFilesKit();
    await file(kit, "b", { eventDay: "2026-12-02" });
    kit.clock.advance(60_000);
    await file(kit, "a", { eventDay: "2026-12-02" });
    await file(kit, "c", { status: "closed", eventDay: "2026-12-01" });
    const search = new StoryFilesForSearch(kit.files, kit.reader, kit.questions, noChanges);
    expect((await search.listPublic("ar", null, 10)).map((entry) => entry.sourceId)).toEqual(["a", "b", "c"]);
    expect((await search.listPublic("ar", "a", 1)).map((entry) => entry.sourceId)).toEqual(["b"]);
    expect(await search.activeForSuggestions("ar", 5)).toEqual([
      { name: "ملف a", path: "/ar/files/file-a" },
      { name: "ملف b", path: "/ar/files/file-b" },
    ]);
  });
});
