import { describe, expect, it } from "vitest";
import { PermissionDeniedError } from "@/server/platform/errors/application-errors";
import { CreateBrief } from "../create-brief.use-case";
import { DeleteBrief } from "../delete-brief.use-case";
import { GetBrief } from "../get-brief.use-case";
import { ListBriefs } from "../list-briefs.use-case";
import { CancelBriefSchedule, PublishBrief, ScheduleBrief, UnpublishBrief } from "../brief-publishing.use-cases";
import { SaveBrief } from "../save-brief.use-case";
import { SearchBriefArticles } from "../search-brief-articles.use-case";
import { checklistAnswers, SOURCES_QUESTION } from "./fakes/in-memory-brief";
import { type BriefKit, briefEditor, briefKit, item, items, owner, writer } from "./brief-test-kit";

const create = (k: BriefKit) => new CreateBrief(k.briefs, k.views, k.audit, k.tx, k.clock, k.ids);
const save = (k: BriefKit) => new SaveBrief(k.briefs, k.articles, k.media, k.views, k.after, k.audit, k.tx, k.clock);
const schedule = (k: BriefKit) => new ScheduleBrief(k.briefs, k.checklist, k.settings, k.views, k.after, k.audit, k.tx, k.clock);
const publish = (k: BriefKit) => new PublishBrief(k.briefs, k.checklist, k.views, k.after, k.audit, k.tx, k.clock);
const cancel = (k: BriefKit) => new CancelBriefSchedule(k.briefs, k.views, k.after, k.audit, k.tx, k.clock);
const unpublish = (k: BriefKit) => new UnpublishBrief(k.briefs, k.views, k.after, k.audit, k.tx, k.clock);
const remove = (k: BriefKit) => new DeleteBrief(k.briefs, k.media, k.after, k.audit, k.tx, k.clock);
const get = (k: BriefKit) => new GetBrief(k.briefs, k.publishDue, k.views, k.clock);
const list = (k: BriefKit) => new ListBriefs(k.briefs, k.publishDue, k.clock);

const MB = 1024 * 1024;
const NOW_ISO = "2026-12-01T15:00:00.000Z";

/** Tomorrow's (2 December) Arabic brief with `count` items. */
async function draft(k: BriefKit, count = 3, language: "ar" | "en" = "ar") {
  const view = await create(k).execute(briefEditor, { language, briefDate: "2026-12-02" });
  if (count === 0) return view;
  return save(k).execute(briefEditor, view.id, { version: view.version, items: items(count) });
}

async function published(k: BriefKit) {
  const view = await draft(k);
  await publish(k).execute(briefEditor, view.id, { checklist: checklistAnswers() });
  k.refresh.tags = [];
  k.search.urls = [];
  k.audit.entries = [];
  return (await k.briefs.findById(view.id))!;
}

describe("brief management (spec 06 §4.1)", () => {
  describe("CreateBrief", () => {
    it("creates an empty draft for today by default, with an audit entry", async () => {
      const k = briefKit();
      const view = await create(k).execute(briefEditor, { language: "ar" });
      expect(view).toMatchObject({ language: "ar", briefDate: "2026-12-01", status: "draft", items: [], distribution: null, version: view.updatedAt });
      expect(k.audit.entries[0]).toMatchObject({ actorId: "u-brief", action: "brief_created", entityType: "daily_brief", entityId: view.id });
    });

    it("refuses a second brief for the same language and day with its id; English on the same day is fine", async () => {
      const k = briefKit();
      const first = await create(k).execute(briefEditor, { language: "ar", briefDate: "2026-12-02" });
      await expect(create(k).execute(briefEditor, { language: "ar", briefDate: "2026-12-02" })).rejects.toMatchObject({ code: "BRIEF_EXISTS", meta: { id: first.id } });
      expect((await create(k).execute(briefEditor, { language: "en", briefDate: "2026-12-02" })).language).toBe("en");
    });

    it("checks the day and the brief permission", async () => {
      const k = briefKit();
      await expect(create(k).execute(briefEditor, { language: "ar", briefDate: "2027-02-01" })).rejects.toMatchObject({ fieldErrors: { briefDate: ["invalid"] } });
      await expect(create(k).execute(writer, { language: "ar" })).rejects.toThrow(PermissionDeniedError);
    });
  });

  describe("SaveBrief", () => {
    it("replaces the items in order, shows linked headlines and records the change", async () => {
      const k = briefKit();
      k.articles.add("a-1", ["ar"]);
      const view = await create(k).execute(briefEditor, { language: "ar", briefDate: "2026-12-02" });
      k.clock.advance(1000);
      const saved = await save(k).execute(briefEditor, view.id, { version: view.version, items: [item(1, "a-1"), item(2)] });
      expect(saved.items.map((i) => [i.position, i.articleTitle])).toEqual([
        [1, "Title a-1"],
        [2, null],
      ]);
      expect(saved.version).not.toBe(view.version);
      expect(k.audit.entries.at(-1)).toMatchObject({ action: "brief_updated", details: { changed: ["items"] } });
      expect(k.refresh.tags).toEqual([]);
    });

    it("refuses a stale version", async () => {
      const k = briefKit();
      const view = await draft(k);
      await expect(save(k).execute(briefEditor, view.id, { version: "2026-12-01T14:00:00.000Z", items: items(3) })).rejects.toMatchObject({ code: "BRIEF_CHANGED" });
    });

    it("refuses an article that isn't published in the brief's language, on that item's field", async () => {
      const k = briefKit();
      k.articles.add("a-en", ["en"]);
      const view = await create(k).execute(briefEditor, { language: "ar", briefDate: "2026-12-02" });
      await expect(save(k).execute(briefEditor, view.id, { version: view.version, items: [item(1), item(2, "a-en")] })).rejects.toMatchObject({
        code: "BRIEF_ARTICLE_NOT_PUBLISHED",
        fieldErrors: { "items.1.articleId": ["not_published"] },
      });
    });

    it("takes audio up to 20 MB, refuses 1 byte more and files that aren't ready; usage is replaced and cleared", async () => {
      const k = briefKit();
      k.media.addAudio("m-ok", 20 * MB);
      k.media.addAudio("m-big", 20 * MB + 1);
      k.media.checks.set("m-processing", { ok: false, reason: "not_ready" });
      let view = await draft(k);
      await expect(save(k).execute(briefEditor, view.id, { version: view.version, audioMediaId: "m-big" })).rejects.toMatchObject({ code: "BRIEF_AUDIO_TOO_LARGE", fieldErrors: { audioMediaId: ["too_large"] } });
      await expect(save(k).execute(briefEditor, view.id, { version: view.version, audioMediaId: "m-processing" })).rejects.toMatchObject({ code: "MEDIA_NOT_READY", fieldErrors: { audioMediaId: ["not_ready"] } });
      view = await save(k).execute(briefEditor, view.id, { version: view.version, audioMediaId: "m-ok" });
      expect(view.audio).toMatchObject({ mediaId: "m-ok", bytes: 20 * MB });
      expect(k.media.usage.get(view.id)).toEqual(["m-ok"]);
      view = await save(k).execute(briefEditor, view.id, { version: view.version, audioMediaId: null });
      expect(view.audio).toBeNull();
      expect(k.media.usage.get(view.id)).toEqual([]);
    });

    it("keeps a published brief at 3 to 5 items, and refreshes its pages only when public", async () => {
      const k = briefKit();
      const brief = await published(k);
      await expect(save(k).execute(briefEditor, brief.id, { version: brief.version, items: items(2) })).rejects.toMatchObject({ code: "BRIEF_ITEM_COUNT" });
      await save(k).execute(briefEditor, brief.id, { version: brief.version, items: items(4) });
      expect(k.refresh.tags).toEqual(["brief:ar:2026-12-02", "briefs:ar", "sitemap:ar"]);
    });
  });

  describe("ScheduleBrief and PublishBrief", () => {
    it("schedules at the usual time by default and keeps the checklist answers in the audit entry", async () => {
      const k = briefKit();
      const view = await draft(k);
      const scheduled = await schedule(k).execute(briefEditor, view.id, { checklist: checklistAnswers() });
      expect(scheduled).toMatchObject({ status: "scheduled", scheduledAt: "2026-12-02T04:00:00.000Z", distribution: { publicUrl: "https://site.test/ar/brief/2026-12-02" } });
      expect(k.audit.entries.at(-1)).toMatchObject({ action: "brief_scheduled", details: { scheduledAt: "2026-12-02T04:00:00.000Z", answers: [{ questionId: SOURCES_QUESTION }, {}, {}] } });
      // The page's cache lifetime now ends at the new time.
      expect(k.refresh.tags).toContain("briefs:ar");
      expect(k.readers.published).toEqual([]);
    });

    it("schedules at a chosen time, refusing one outside the rule", async () => {
      const k = briefKit();
      const view = await draft(k);
      await expect(schedule(k).execute(briefEditor, view.id, { scheduledAt: "2026-12-03T04:00:00Z", checklist: checklistAnswers() })).rejects.toMatchObject({ code: "BRIEF_SCHEDULE_INVALID" });
      const scheduled = await schedule(k).execute(briefEditor, view.id, { scheduledAt: "2026-12-01T18:30:00Z", checklist: checklistAnswers() });
      expect(scheduled.scheduledAt).toBe("2026-12-01T18:30:00.000Z");
    });

    it("asks the short breaking checklist: missing answers and an unconfirmed risky answer are refused", async () => {
      const k = briefKit();
      const view = await draft(k);
      await expect(schedule(k).execute(briefEditor, view.id, { checklist: [] })).rejects.toMatchObject({ code: "ARTICLE_CHECKLIST_INCOMPLETE" });
      await expect(publish(k).execute(briefEditor, view.id, { checklist: checklistAnswers(true) })).rejects.toMatchObject({ code: "ARTICLE_CHECKLIST_RISKY_NOT_CONFIRMED" });
      expect((await k.briefs.findById(view.id))?.props.status).toBe("draft");
      const done = await publish(k).execute(briefEditor, view.id, { checklist: checklistAnswers(true), confirmRisky: true });
      expect(done.status).toBe("published");
      expect(k.audit.entries.at(-1)).toMatchObject({ action: "brief_published", details: { risky: true } });
    });

    it("refuses with fewer than 3 items, before the checklist", async () => {
      const k = briefKit();
      const view = await draft(k, 2);
      await expect(schedule(k).execute(briefEditor, view.id, { checklist: [] })).rejects.toMatchObject({ code: "BRIEF_ITEM_COUNT" });
      await expect(publish(k).execute(briefEditor, view.id, { checklist: [] })).rejects.toMatchObject({ code: "BRIEF_ITEM_COUNT" });
    });

    it("publishing refreshes the pages, tells search engines and readers, and offers the WhatsApp text", async () => {
      const k = briefKit();
      const view = await draft(k);
      const done = await publish(k).execute(briefEditor, view.id, { checklist: checklistAnswers() });
      expect(done).toMatchObject({ status: "published", publishedAt: NOW_ISO });
      expect(done.distribution?.whatsappText).toContain("*موجز اليوم · 2 ديسمبر 2026*");
      expect(k.refresh.tags).toEqual(["brief:ar:2026-12-02", "briefs:ar", "sitemap:ar"]);
      expect(k.search.urls).toEqual(["https://site.test/ar/brief/2026-12-02", "https://site.test/ar/brief"]);
      expect(k.readers.published).toEqual([{ id: view.id, language: "ar", briefDate: "2026-12-02" }]);
      await expect(publish(k).execute(briefEditor, view.id, { checklist: checklistAnswers() })).rejects.toMatchObject({ code: "BRIEF_WRONG_STATE" });
    });
  });

  describe("CancelBriefSchedule, UnpublishBrief and DeleteBrief", () => {
    it("cancels a schedule back to a draft; a draft has no schedule to cancel", async () => {
      const k = briefKit();
      const view = await draft(k);
      await expect(cancel(k).execute(briefEditor, view.id)).rejects.toMatchObject({ code: "BRIEF_WRONG_STATE" });
      await schedule(k).execute(briefEditor, view.id, { checklist: checklistAnswers() });
      expect((await cancel(k).execute(briefEditor, view.id)).status).toBe("draft");
      expect(k.audit.actions().at(-1)).toBe("brief_schedule_cancelled");
    });

    it("unpublishes a published brief and refreshes its pages", async () => {
      const k = briefKit();
      const brief = await published(k);
      expect((await unpublish(k).execute(briefEditor, brief.id)).status).toBe("draft");
      expect(k.audit.actions()).toEqual(["brief_unpublished"]);
      expect(k.refresh.tags).toContain("brief:ar:2026-12-02");
      await expect(unpublish(k).execute(briefEditor, brief.id)).rejects.toMatchObject({ code: "BRIEF_WRONG_STATE" });
    });

    it("deletes drafts and clears their audio usage, but never a published brief", async () => {
      const k = briefKit();
      k.media.addAudio("m-1", MB);
      const view = await draft(k);
      await save(k).execute(briefEditor, view.id, { version: (await k.briefs.findById(view.id))!.version, audioMediaId: "m-1" });
      await remove(k).execute(briefEditor, view.id);
      expect(await k.briefs.findById(view.id)).toBeNull();
      expect(k.media.usage.get(view.id)).toEqual([]);
      expect(k.audit.actions().at(-1)).toBe("brief_deleted");
      await expect(remove(k).execute(briefEditor, view.id)).rejects.toMatchObject({ code: "BRIEF_NOT_FOUND" });
      const brief = await published(k);
      await expect(remove(k).execute(briefEditor, brief.id)).rejects.toMatchObject({ code: "BRIEF_PUBLISHED" });
    });

    it("every write needs the brief permission", async () => {
      const k = briefKit();
      const view = await draft(k);
      const calls = [
        () => save(k).execute(writer, view.id, { version: view.version }),
        () => schedule(k).execute(writer, view.id, { checklist: [] }),
        () => publish(k).execute(writer, view.id, { checklist: [] }),
        () => cancel(k).execute(writer, view.id),
        () => unpublish(k).execute(writer, view.id),
        () => remove(k).execute(writer, view.id),
        () => get(k).execute(writer, view.id),
        () => list(k).execute(writer, { page: 1, pageSize: 20 }),
        () => new SearchBriefArticles(k.articles).execute(writer, { language: "ar", q: "" }),
      ];
      for (const call of calls) await expect(call()).rejects.toThrow(PermissionDeniedError);
    });
  });

  describe("GetBrief and ListBriefs", () => {
    it("settle a due scheduled brief, so the dashboard never shows a stale Scheduled", async () => {
      const k = briefKit();
      const view = await draft(k);
      await schedule(k).execute(briefEditor, view.id, { checklist: checklistAnswers() });
      k.clock.advance(14 * 60 * 60 * 1000);
      const opened = await get(k).execute(owner, view.id);
      expect(opened).toMatchObject({ status: "published", publishedAt: "2026-12-02T04:00:00.000Z", isLate: false });
      expect(k.audit.entries.at(-1)).toMatchObject({ actorId: null, action: "brief_published", details: { onSchedule: true } });
    });

    it("lists newest day first with item counts, filters and settles due briefs in the page", async () => {
      const k = briefKit();
      const tomorrow = await draft(k, 3);
      await create(k).execute(briefEditor, { language: "ar", briefDate: "2026-12-01" });
      await draft(k, 4, "en");
      await schedule(k).execute(briefEditor, tomorrow.id, { checklist: checklistAnswers() });
      k.clock.advance(14 * 60 * 60 * 1000);
      const all = await list(k).execute(briefEditor, { page: 1, pageSize: 20 });
      expect(all.items.map((b) => [b.briefDate, b.language, b.itemCount, b.status])).toEqual([
        ["2026-12-02", "ar", 3, "published"],
        ["2026-12-02", "en", 4, "draft"],
        ["2026-12-01", "ar", 0, "draft"],
      ]);
      expect(all.meta).toEqual({ page: 1, pageSize: 20, total: 3 });
      expect((await list(k).execute(briefEditor, { language: "en", page: 1, pageSize: 20 })).items).toHaveLength(1);
      expect((await list(k).execute(briefEditor, { date: "2026-12-01", status: "draft", page: 1, pageSize: 20 })).items).toHaveLength(1);
    });

    it("GetBrief answers not found", async () => {
      await expect(get(briefKit()).execute(owner, "missing")).rejects.toMatchObject({ code: "BRIEF_NOT_FOUND" });
    });
  });

  describe("SearchBriefArticles", () => {
    it("offers published articles in the language with the prefill: first point and why it matters", async () => {
      const k = briefKit();
      k.articles.add("a-1", ["ar"]);
      k.articles.add("a-2", ["ar"], { whatHappened: [], whyItMatters: null });
      k.articles.add("a-3", ["en"]);
      const options = await new SearchBriefArticles(k.articles).execute(briefEditor, { language: "ar", q: "title" });
      expect(options).toEqual([
        { articleId: "a-1", slug: "article-a-1", title: "Title a-1", publishedAt: "2026-11-30T09:00:00.000Z", prefill: { whatHappened: "First point a-1", whyItMatters: "Matters a-1" } },
        { articleId: "a-2", slug: "article-a-2", title: "Title a-2", publishedAt: "2026-11-30T09:00:00.000Z", prefill: { whatHappened: "Title a-2", whyItMatters: null } },
      ]);
    });
  });
});

