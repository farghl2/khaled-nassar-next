import { StoryFileClosedError, StoryFilesNotFoundError, StoryFilesPerArticleLimitError } from "../../domain/story-file-errors";
import { StoryFile } from "../../domain/story-file";
import { TimelineEvent } from "../../domain/timeline-event";
import {
  CountActiveStoryFiles,
  GetArticleStoryFileContext,
  GetStoryFileRefs,
  ResolveStoryFilesForLinking,
  SyncArticleTimelineEvents,
} from "../for-articles.use-cases";
import { publishedArticle } from "./fakes/in-memory-story-files";
import { storyFilesKit, type StoryFilesKit } from "./story-files-test-kit";

async function file(kit: StoryFilesKit, id: string, status: "draft" | "active" | "closed" = "active") {
  const created = StoryFile.create({ id, nameAr: `ملف ${id}`, nameEn: `File ${id}`, whereAr: "وين وصلنا", slug: `file-${id}`, imageId: "m-1", createdBy: "u", now: kit.clock.now() });
  if (status !== "draft") created.makePublic(kit.clock.now());
  if (status === "closed") created.close(kit.clock.now());
  await kit.files.save(created);
  return id;
}

const sync = (kit: StoryFilesKit) => new SyncArticleTimelineEvents(kit.events, kit.reader, kit.files, kit.clock, kit.ids);

describe("story files for the articles module (spec 05 §4)", () => {
  it("resolves files in order without repeats, and refuses unknown, too many and newly closed files", async () => {
    const kit = storyFilesKit();
    await file(kit, "f-1");
    await file(kit, "f-2", "draft");
    await file(kit, "f-3", "closed");
    await file(kit, "f-4");
    const resolve = new ResolveStoryFilesForLinking(kit.files);

    const refs = await resolve.execute({ storyFileIds: ["f-2", "f-1", "f-2"], keepIds: [] });
    expect(refs.map((ref) => [ref.id, ref.status])).toEqual([
      ["f-2", "draft"],
      ["f-1", "active"],
    ]);
    await expect(resolve.execute({ storyFileIds: ["f-1", "missing"], keepIds: [] })).rejects.toThrow(StoryFilesNotFoundError);
    await expect(resolve.execute({ storyFileIds: ["f-1", "f-2", "f-3", "f-4"], keepIds: ["f-3"] })).rejects.toThrow(StoryFilesPerArticleLimitError);
    await expect(resolve.execute({ storyFileIds: ["f-3"], keepIds: [] })).rejects.toThrow(StoryFileClosedError);
    // An article already in a closed file keeps its link.
    expect((await resolve.execute({ storyFileIds: ["f-3"], keepIds: ["f-3"] }))[0]?.status).toBe("closed");
  });

  it("adds a linked event for a new file and removes the event of a removed file, keeping the rest", async () => {
    const kit = storyFilesKit();
    await file(kit, "f-1");
    await file(kit, "f-2");
    await kit.events.save(TimelineEvent.createLinked({ id: "e-kept", storyFileId: "f-1", articleId: "a-1", position: 1, createdBy: "u", now: kit.clock.now() }));

    const first = await sync(kit).execute({ articleId: "a-1", storyFileIds: ["f-1", "f-2"], actorId: "u" });
    expect(first).toEqual({ addedTo: ["f-2"], removedFrom: [] });
    expect((await kit.events.findLinked("a-1")).map((event) => event.props.storyFileId).sort()).toEqual(["f-1", "f-2"]);

    const second = await sync(kit).execute({ articleId: "a-1", storyFileIds: ["f-1"], actorId: "u" });
    expect(second).toEqual({ addedTo: [], removedFrom: ["f-2"] });
    expect((await kit.events.findLinked("a-1")).map((event) => event.props.id)).toEqual(["e-kept"]);
  });

  it("gives refs in the article's order and counts active files", async () => {
    const kit = storyFilesKit();
    await file(kit, "f-1");
    await file(kit, "f-2", "closed");
    await file(kit, "f-3", "draft");
    expect((await new GetStoryFileRefs(kit.files).execute(["f-2", "gone", "f-1"])).map((ref) => ref.id)).toEqual(["f-2", "f-1"]);
    expect(await new CountActiveStoryFiles(kit.files).execute()).toBe(1);
  });

  it("builds the article page context from the first file listed in the language", async () => {
    const kit = storyFilesKit();
    await file(kit, "f-draft", "draft");
    await file(kit, "f-1");
    kit.articles.articles.set("a-1", publishedArticle("a-1", ["ar"], new Date("2026-12-01T09:00:00Z")));
    kit.articles.articles.set("a-2", publishedArticle("a-2", ["ar"], new Date("2026-12-02T09:00:00Z")));
    kit.articles.links.set("f-1", ["a-1", "a-2"]);
    await kit.events.save(TimelineEvent.createLinked({ id: "e-1", storyFileId: "f-1", articleId: "a-1", position: 1, createdBy: "u", now: kit.clock.now() }));
    await kit.events.save(TimelineEvent.createLinked({ id: "e-2", storyFileId: "f-1", articleId: "a-2", position: 1, createdBy: "u", now: kit.clock.now() }));
    const context = new GetArticleStoryFileContext(kit.files, kit.reader);

    const ar = await context.execute({ articleId: "a-1", storyFileIds: ["f-draft", "f-1"], language: "ar" });
    expect(ar).toEqual({
      partOf: { id: "f-1", slug: "file-f-1", name: "ملف f-1" },
      latest: [{ day: "2026-12-02", line: "ar title a-2", articleSlug: "article-a-2", isKey: false }],
      isPartOf: [{ slug: "file-f-1", name: "ملف f-1" }],
    });
    // No English "Where things stand" and no English entries: not listed in English.
    expect(await context.execute({ articleId: "a-1", storyFileIds: ["f-1"], language: "en" })).toBeNull();
    expect(await context.execute({ articleId: "a-1", storyFileIds: [], language: "ar" })).toBeNull();
  });
});
