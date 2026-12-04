import { PermissionDeniedError } from "@/server/platform/errors/application-errors";
import { StoryFile } from "../../domain/story-file";
import { TimelineEvent } from "../../domain/timeline-event";
import { CreateStoryFile } from "../create-story-file.use-case";
import { DeleteStoryFile } from "../delete-story-file.use-case";
import { GetStoryFileForEditing } from "../get-story-file.use-case";
import { ListStoryFileOptions, ListStoryFilesForDashboard } from "../list-story-files.use-case";
import { ChangeStoryFileSlug, CheckStoryFileSlug } from "../story-file-slug.use-cases";
import { CloseStoryFile, MakeStoryFilePublic, ReopenStoryFile, RetryStoryFileRefresh } from "../story-file-status.use-cases";
import { UpdateStoryFile } from "../update-story-file.use-case";
import { publishedArticle } from "./fakes/in-memory-story-files";
import { editor, owner, SITE_URL, storyFilesKit, type StoryFilesKit, writer } from "./story-files-test-kit";

const create = (kit: StoryFilesKit) => new CreateStoryFile(kit.files, kit.redirects, kit.media, kit.editor, kit.audit, kit.tx, kit.clock, kit.ids);
const update = (kit: StoryFilesKit) => new UpdateStoryFile(kit.files, kit.media, kit.editor, kit.after, kit.audit, kit.tx, kit.clock);
const changeSlug = (kit: StoryFilesKit) => new ChangeStoryFileSlug(kit.files, kit.redirects, kit.reader, kit.editor, kit.after, kit.audit, kit.tx, kit.clock);
const status = (kit: StoryFilesKit) => [kit.files, kit.reader, kit.editor, kit.after, kit.audit, kit.tx, kit.clock] as const;

/** A file with an Arabic manual event, ready to go public. */
async function readyDraft(kit: StoryFilesKit, slug = "media-law") {
  const view = await create(kit).execute(editor, { nameAr: "قانون الإعلام", whereAr: "المجلس أقر القانون.", slug, imageId: "m-1" });
  await kit.events.save(
    TimelineEvent.createManual({ id: `e-${slug}`, storyFileId: view.id, eventDate: "2026-12-01", textAr: "المجلس يقر القانون", sourceAr: "الجريدة", position: 1, createdBy: "u", now: kit.clock.now() }),
  );
  return view.id;
}

async function publicFile(kit: StoryFilesKit, slug = "media-law") {
  const id = await readyDraft(kit, slug);
  await new MakeStoryFilePublic(...status(kit)).execute(editor, id);
  kit.refresh.tags = [];
  kit.search.urls = [];
  return id;
}

describe("story file management (spec 05 §4)", () => {
  describe("CreateStoryFile", () => {
    it("saves a draft, records the image and the audit entry", async () => {
      const kit = storyFilesKit();
      const view = await create(kit).execute(editor, { nameAr: "قانون الإعلام", slug: "media-law", imageId: "m-1" });

      expect(view.status).toBe("draft");
      expect(view.readiness).toEqual({ slug: true, image: true, ar: false, en: false, listedIn: [] });
      expect(view.image?.id).toBe("m-1");
      expect(kit.media.usage.get(view.id)).toEqual(["m-1"]);
      expect(kit.audit.actions()).toEqual(["story_file_created"]);
      expect(view.can.delete).toBe(false);
      expect((await create(kit).execute(owner, { nameAr: "ملف آخر" })).can.delete).toBe(true);
    });

    it("needs the files permission", async () => {
      await expect(create(storyFilesKit()).execute(writer, { nameAr: "ملف" })).rejects.toThrow(PermissionDeniedError);
    });

    it("refuses a taken slug with a suggestion, and a reserved one", async () => {
      const kit = storyFilesKit();
      await create(kit).execute(editor, { nameAr: "ملف", slug: "housing" });
      await expect(create(kit).execute(editor, { nameAr: "ملف ٢", slug: "housing" })).rejects.toMatchObject({
        code: "STORY_FILE_SLUG_TAKEN",
        meta: { suggestion: "housing-2" },
      });
      await kit.redirects.add("old-housing", "housing");
      await expect(create(kit).execute(editor, { nameAr: "ملف ٣", slug: "old-housing" })).rejects.toMatchObject({ code: "STORY_FILE_SLUG_RESERVED" });
    });

    it("refuses an image that isn't ready, and passes on image warnings", async () => {
      const kit = storyFilesKit();
      kit.media.checks.set("m-bad", { ok: false, reason: "not_ready" });
      kit.media.checks.set("m-narrow", { ok: true, warnings: ["FEATURED_IMAGE_TOO_NARROW"] });
      await expect(create(kit).execute(editor, { nameAr: "ملف", imageId: "m-bad" })).rejects.toMatchObject({ code: "MEDIA_NOT_READY" });
      expect((await create(kit).execute(editor, { nameAr: "ملف", imageId: "m-narrow" })).warnings).toEqual(["FEATURED_IMAGE_TOO_NARROW"]);
    });

    it("warns above 6 active files", async () => {
      const kit = storyFilesKit();
      for (let n = 0; n < 7; n += 1) {
        const file = StoryFile.create({ id: `f-${n}`, nameAr: "ملف", whereAr: "وين", slug: `f-${n}`, imageId: "m", createdBy: "u", now: kit.clock.now() });
        file.makePublic(kit.clock.now());
        await kit.files.save(file);
      }
      expect((await create(kit).execute(editor, { nameAr: "ملف جديد" })).warnings).toEqual(["MANY_ACTIVE_FILES"]);
    });
  });

  describe("lists", () => {
    it("lists active, draft, closed with counts per language", async () => {
      const kit = storyFilesKit();
      const active = await publicFile(kit, "active-file");
      const draft = await readyDraft(kit, "draft-file");
      const closed = await publicFile(kit, "closed-file");
      await new CloseStoryFile(...status(kit)).execute(editor, closed);
      kit.articles.links.set(active, ["a-1"]);
      kit.articles.articles.set("a-1", publishedArticle("a-1", ["ar"]));

      const result = await new ListStoryFilesForDashboard(kit.files, kit.reader, kit.media).execute(editor, { page: 1, pageSize: 20 });
      expect(result.items.map((item) => item.id)).toEqual([active, draft, closed]);
      expect(result.meta).toEqual({ page: 1, pageSize: 20, total: 3, activeCount: 1 });
      expect(result.items[0]).toMatchObject({ linkedArticles: 1, updates: { ar: 1, en: 0 }, listedIn: ["ar"], refreshFailed: false });
      expect(result.items[1]?.listedIn).toEqual([]);

      const found = await new ListStoryFilesForDashboard(kit.files, kit.reader, kit.media).execute(editor, { q: "draft", page: 1, pageSize: 20 });
      expect(found.items.map((item) => item.id)).toEqual([draft]);
      await expect(new ListStoryFilesForDashboard(kit.files, kit.reader, kit.media).execute(writer, { page: 1, pageSize: 20 })).rejects.toThrow(PermissionDeniedError);
    });

    it("offers drafts and active files to the picker, closed ones only by id", async () => {
      const kit = storyFilesKit();
      const active = await publicFile(kit, "active-file");
      const draft = await readyDraft(kit, "draft-file");
      const closed = await publicFile(kit, "closed-file");
      await new CloseStoryFile(...status(kit)).execute(editor, closed);

      const options = new ListStoryFileOptions(kit.files);
      expect((await options.execute(writer, {})).map((o) => o.id)).toEqual([active, draft]);
      expect((await options.execute(writer, { ids: [closed] })).map((o) => o.status)).toEqual(["closed"]);
    });
  });

  describe("GetStoryFileForEditing", () => {
    it("returns the file or 404", async () => {
      const kit = storyFilesKit();
      const id = await readyDraft(kit);
      const view = await new GetStoryFileForEditing(kit.files, kit.editor).execute(editor, id);
      expect(view.timeline).toHaveLength(1);
      expect(view.readiness.ar).toBe(true);
      await expect(new GetStoryFileForEditing(kit.files, kit.editor).execute(editor, "missing")).rejects.toMatchObject({ code: "STORY_FILE_NOT_FOUND" });
    });
  });

  describe("UpdateStoryFile", () => {
    it("updates a draft without refreshing pages", async () => {
      const kit = storyFilesKit();
      const id = await readyDraft(kit);
      const view = await update(kit).execute(editor, id, { nameEn: "Media law", whereEn: "The assembly passed it." });
      expect(view.readiness.en).toBe(true);
      expect(kit.refresh.tags).toEqual([]);
    });

    it("refreshes a public file's pages and replaces the image usage", async () => {
      const kit = storyFilesKit();
      const id = await publicFile(kit);
      await update(kit).execute(editor, id, { imageId: "m-2" });
      expect(kit.media.usage.get(id)).toEqual(["m-2"]);
      expect(kit.refresh.tags).toEqual(expect.arrayContaining([`story-file:${id}`, "story-files:ar", "story-files:en", "sitemap:ar", `feed:story-file:${id}`]));
    });

    it("marks a failed refresh, and a later success clears it", async () => {
      const kit = storyFilesKit();
      const id = await publicFile(kit);
      kit.refresh.ok = false;
      const failed = await update(kit).execute(editor, id, { descriptionAr: "وصف" });
      expect(failed.refreshFailed).toBe(true);
      expect(kit.audit.actions()).toContain("public_refresh_failed");

      kit.refresh.ok = true;
      expect((await new RetryStoryFileRefresh(kit.files, kit.editor, kit.after).execute(editor, id)).refreshFailed).toBe(false);
    });
  });

  describe("slugs", () => {
    it("changes a never-public file's slug freely, without a redirect", async () => {
      const kit = storyFilesKit();
      const id = await readyDraft(kit);
      const view = await changeSlug(kit).execute(editor, id, { slug: "new-media-law" });
      expect(view.slug).toBe("new-media-law");
      expect(kit.redirects.rows.size).toBe(0);
    });

    it("needs a confirmation on a public file, then redirects the old slug and refreshes", async () => {
      const kit = storyFilesKit();
      const id = await publicFile(kit);
      await expect(changeSlug(kit).execute(editor, id, { slug: "new-media-law" })).rejects.toMatchObject({ code: "STORY_FILE_SLUG_CHANGE_NOT_CONFIRMED" });

      await changeSlug(kit).execute(editor, id, { slug: "new-media-law", confirmRedirect: true });
      expect(kit.redirects.rows.get("media-law")).toBe("new-media-law");
      expect(kit.refresh.tags).toEqual(expect.arrayContaining(["story-file-slug:ar:media-law", "story-file-slug:en:new-media-law", "redirects"]));
      expect(kit.search.urls).toContain(`${SITE_URL}/ar/files/new-media-law`);
    });

    it("lets a file take back its own earlier slug", async () => {
      const kit = storyFilesKit();
      const id = await publicFile(kit);
      await changeSlug(kit).execute(editor, id, { slug: "new-media-law", confirmRedirect: true });
      const back = await changeSlug(kit).execute(editor, id, { slug: "media-law", confirmRedirect: true });
      expect(back.slug).toBe("media-law");
    });

    it("checks a slug live, with a suggestion", async () => {
      const kit = storyFilesKit();
      const id = await readyDraft(kit);
      const check = new CheckStoryFileSlug(kit.files, kit.redirects);
      expect(await check.execute(editor, { slug: "media-law", fileId: id })).toEqual({ slug: "media-law", available: true });
      expect(await check.execute(editor, { slug: "media-law" })).toEqual({ slug: "media-law", available: false, reason: "taken", suggestion: "media-law-2" });
      await expect(check.execute(editor, { slug: "Bad" })).rejects.toMatchObject({ code: "STORY_FILE_SLUG_INVALID" });
    });
  });

  describe("status", () => {
    it("makes a ready file public, refreshes and tells search engines", async () => {
      const kit = storyFilesKit();
      const id = await readyDraft(kit);
      const view = await new MakeStoryFilePublic(...status(kit)).execute(editor, id);
      expect(view.status).toBe("active");
      expect(view.readiness.listedIn).toEqual(["ar"]);
      expect(kit.refresh.tags).toContain(`story-file:${id}`);
      expect(kit.search.urls).toEqual([`${SITE_URL}/ar/files/media-law`, `${SITE_URL}/ar/files`]);
      expect(kit.audit.actions()).toContain("story_file_made_public");
    });

    it("lists what is missing", async () => {
      const kit = storyFilesKit();
      const { id } = await create(kit).execute(editor, { nameAr: "ملف" });
      await expect(new MakeStoryFilePublic(...status(kit)).execute(editor, id)).rejects.toMatchObject({
        code: "STORY_FILE_NOT_READY",
        meta: { missing: ["slug", "image", "language"] },
      });
    });

    it("closes and reopens, refusing the wrong order", async () => {
      const kit = storyFilesKit();
      const id = await publicFile(kit);
      await expect(new ReopenStoryFile(...status(kit)).execute(editor, id)).rejects.toMatchObject({ code: "STORY_FILE_STATUS_CONFLICT" });
      expect((await new CloseStoryFile(...status(kit)).execute(editor, id)).status).toBe("closed");
      expect((await new ReopenStoryFile(...status(kit)).execute(editor, id)).status).toBe("active");
    });
  });

  describe("DeleteStoryFile", () => {
    const remove = (kit: StoryFilesKit) => new DeleteStoryFile(kit.files, kit.articles, kit.media, kit.audit, kit.tx);

    it("deletes a never-public draft with its links and image usage; needs files and delete", async () => {
      const kit = storyFilesKit();
      const id = await readyDraft(kit);
      kit.articles.links.set(id, ["a-1"]);

      await expect(remove(kit).execute(editor, id)).rejects.toThrow(PermissionDeniedError);
      await remove(kit).execute(owner, id);
      expect(await kit.files.findById(id)).toBeNull();
      expect(kit.articles.links.has(id)).toBe(false);
      expect(kit.media.usage.get(id)).toEqual([]);
      expect(kit.audit.actions()).toContain("story_file_deleted");
    });

    it("refuses a file that was public, even after closing", async () => {
      const kit = storyFilesKit();
      const id = await publicFile(kit);
      await new CloseStoryFile(...status(kit)).execute(editor, id);
      await expect(remove(kit).execute(owner, id)).rejects.toMatchObject({ code: "STORY_FILE_NOT_DELETABLE" });
    });
  });
});
