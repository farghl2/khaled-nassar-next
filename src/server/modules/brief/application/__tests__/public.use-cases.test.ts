import { describe, expect, it } from "vitest";
import { BriefDate } from "../../domain/brief-date";
import { DailyBrief } from "../../domain/daily-brief";
import { GetHomeBrief, GetPublicBrief, ListBriefSitemapEntries, ListPublicBriefs } from "../public.use-cases";
import { briefKit, item, NOW, type BriefKit } from "./brief-test-kit";

type Plan = { id: string; day: string; language?: "ar" | "en"; publishAt?: string; scheduleAt?: string; articleId?: string };

async function store(k: BriefKit, plan: Plan) {
  const brief = DailyBrief.create({ id: plan.id, language: plan.language ?? "ar", briefDate: BriefDate.of(plan.day), createdBy: "u-1", now: NOW });
  brief.replaceItems([item(1, plan.articleId), item(2), item(3)], NOW);
  if (plan.publishAt) brief.publish(new Date(plan.publishAt));
  if (plan.scheduleAt) brief.schedule(new Date(plan.scheduleAt), NOW);
  await k.briefs.save(brief);
}

const getPublic = (k: BriefKit) => new GetPublicBrief(k.briefs, k.articles, k.media, k.settings, k.clock);

describe("public brief reads (spec 06 §4.1, §2.7 A)", () => {
  it("shows a scheduled brief at its time without any job, and not one second before", async () => {
    const k = briefKit();
    await store(k, { id: "b-1", day: "2026-12-02", scheduleAt: "2026-12-02T04:00:00Z" });
    k.clock.advance(13 * 60 * 60 * 1000 - 1000);
    expect((await getPublic(k).execute({ language: "ar", date: "2026-12-02" })).brief).toBeNull();
    k.clock.advance(1000);
    const result = await getPublic(k).execute({ language: "ar", date: "2026-12-02" });
    expect(result.brief).toMatchObject({ briefDate: "2026-12-02", isToday: true, publishedAt: "2026-12-02T04:00:00.000Z" });
    expect((await k.briefs.findById("b-1"))?.props.status).toBe("scheduled");
  });

  it("without a day shows today's brief, else the latest one marked not today, with the usual time", async () => {
    const k = briefKit();
    await store(k, { id: "b-old", day: "2026-11-30", publishAt: "2026-11-30T04:00:00Z" });
    const yesterday = await getPublic(k).execute({ language: "ar" });
    expect(yesterday).toMatchObject({ brief: { briefDate: "2026-11-30", isToday: false }, usualTime: "07:00" });
    await store(k, { id: "b-today", day: "2026-12-01", publishAt: "2026-12-01T04:00:00Z" });
    expect((await getPublic(k).execute({ language: "ar" })).brief).toMatchObject({ briefDate: "2026-12-01", isToday: true });
    expect((await getPublic(k).execute({ language: "en" })).brief).toBeNull();
  });

  it("gives the next scheduled time in that language only, for the cache lifetime", async () => {
    const k = briefKit();
    await store(k, { id: "b-ar", day: "2026-12-02", scheduleAt: "2026-12-02T04:00:00Z" });
    await store(k, { id: "b-en", day: "2026-12-02", language: "en", scheduleAt: "2026-12-01T16:00:00Z" });
    expect((await getPublic(k).execute({ language: "ar" })).nextChangeAt).toBe("2026-12-02T04:00:00.000Z");
    expect((await getPublic(k).execute({ language: "en" })).nextChangeAt).toBe("2026-12-01T16:00:00.000Z");
  });

  it("links only articles still published in the language, keeps the take, and shows ready audio", async () => {
    const k = briefKit();
    k.articles.add("a-live", ["ar"]);
    await store(k, { id: "b-1", day: "2026-12-01", publishAt: "2026-12-01T04:00:00Z", articleId: "a-live" });
    await store(k, { id: "b-2", day: "2026-11-30", publishAt: "2026-11-30T04:00:00Z", articleId: "a-gone" });
    const withLink = await getPublic(k).execute({ language: "ar", date: "2026-12-01" });
    expect(withLink.brief?.items[0]).toEqual({ position: 1, whatHappened: "What happened 1", whyItMatters: "Why it matters 1", myTake: null, article: { slug: "article-a-live", title: "Title a-live" } });
    expect((await getPublic(k).execute({ language: "ar", date: "2026-11-30" })).brief?.items[0]?.article).toBeNull();

    k.media.addAudio("m-1", 1000);
    const brief = (await k.briefs.findById("b-1"))!;
    brief.setAudio("m-1", NOW);
    await k.briefs.save(brief);
    expect((await getPublic(k).execute({ language: "ar", date: "2026-12-01" })).brief?.audio).toEqual({ url: "https://media.test/m-1.mp3", durationSeconds: 120 });
  });

  it("answers null for a day with no public brief or a day that isn't one", async () => {
    const k = briefKit();
    await store(k, { id: "b-draft", day: "2026-12-01" });
    expect((await getPublic(k).execute({ language: "ar", date: "2026-12-01" })).brief).toBeNull();
    expect((await getPublic(k).execute({ language: "ar", date: "2026-13-01" })).brief).toBeNull();
  });

  it("the home block shows today's brief or yesterday's with its date", async () => {
    const k = briefKit();
    await store(k, { id: "b-old", day: "2026-11-30", publishAt: "2026-11-30T04:00:00Z" });
    const home = await new GetHomeBrief(k.briefs, k.media, k.clock).execute({ language: "ar" });
    expect(home).toEqual({ brief: { briefDate: "2026-11-30", isToday: false, lines: ["What happened 1", "What happened 2", "What happened 3"], itemCount: 3, audio: null }, nextChangeAt: null });
    expect((await new GetHomeBrief(k.briefs, k.media, k.clock).execute({ language: "en" })).brief).toBeNull();
  });

  it("the archive lists public briefs only, newest first, 30 a page; the sitemap lists them all", async () => {
    const k = briefKit();
    await store(k, { id: "b-1", day: "2026-11-29", publishAt: "2026-11-29T04:00:00Z" });
    await store(k, { id: "b-2", day: "2026-11-30", publishAt: "2026-11-30T04:00:00Z" });
    await store(k, { id: "b-3", day: "2026-12-01" });
    const archive = await new ListPublicBriefs(k.briefs, k.clock).execute({ language: "ar", page: 1 });
    expect(archive).toEqual({ items: [{ briefDate: "2026-11-30", itemCount: 3 }, { briefDate: "2026-11-29", itemCount: 3 }], meta: { page: 1, pageSize: 30, total: 2 }, nextChangeAt: null });
    // A scheduled brief joins the archive at its time: the archive's cache ends then (spec 06 §7).
    await store(k, { id: "b-4", day: "2026-12-02", scheduleAt: "2026-12-02T04:00:00Z" });
    expect((await new ListPublicBriefs(k.briefs, k.clock).execute({ language: "ar", page: 1 })).nextChangeAt).toBe("2026-12-02T04:00:00.000Z");
    expect(await new ListBriefSitemapEntries(k.briefs, k.clock).execute({ language: "ar" })).toEqual([
      { briefDate: "2026-11-30", lastModified: new Date("2026-11-30T04:00:00Z") },
      { briefDate: "2026-11-29", lastModified: new Date("2026-11-29T04:00:00Z") },
    ]);
  });
});
