import { describe, expect, it } from "vitest";
import { MovableClock, PassThroughTransactionRunner, RecordingAuditLog, RecordingPageRevalidator, SequentialIds } from "@/server/platform/testing/fakes";
import { BreakingAlert } from "../../domain/breaking-alert";
import { EndLiveCoverage, StartLiveCoverage, UpdateLiveCoverage } from "../live-coverage.use-cases";
import { GetLiveCoverage, GetPublicLiveCoverage, ListLiveCoverages, ListLiveSitemapEntries } from "../live-reads.use-cases";
import { DeleteLiveUpdate, EditLiveUpdate, PostLiveUpdate } from "../live-updates.use-cases";
import { FakePublishedArticles, InMemoryBreakingAlertRepository } from "./fakes/in-memory-live";
import { FakeLiveMedia, InMemoryLiveCoverageRepository, RecordingIndexNow, RecordingLiveNotifications } from "./fakes/in-memory-live-coverage";
import { actorWith, BREAKING_AR, hoursFromNow, NOW, owner } from "./live-test-kit";

const reporter = actorWith(["live"], "u-live");
const CLIENT_1 = "01950000-0000-7000-8000-0000000000d1";
const CLIENT_2 = "01950000-0000-7000-8000-0000000000d2";

function kit() {
  const coverages = new InMemoryLiveCoverageRepository();
  const alerts = new InMemoryBreakingAlertRepository();
  const articles = new FakePublishedArticles();
  articles.add(BREAKING_AR, ["ar"], new Date("2026-12-13T08:00:00Z"), "breaking");
  const media = new FakeLiveMedia();
  const pages = new RecordingPageRevalidator();
  const indexNow = new RecordingIndexNow();
  const notifications = new RecordingLiveNotifications();
  const audit = new RecordingAuditLog();
  const tx = new PassThroughTransactionRunner();
  const ids = new SequentialIds();
  const clock = new MovableClock(NOW);
  const deps = { coverages, media, pages, audit, tx, clock };
  return {
    coverages,
    alerts,
    media,
    pages,
    indexNow,
    notifications,
    audit,
    clock,
    start: new StartLiveCoverage(coverages, alerts, articles, pages, indexNow, audit, tx, ids, clock, "https://site.test"),
    update: new UpdateLiveCoverage(coverages, pages, audit, tx, clock),
    end: new EndLiveCoverage(coverages, alerts, pages, audit, tx, clock),
    post: new PostLiveUpdate(deps, notifications, ids),
    edit: new EditLiveUpdate(deps),
    remove: new DeleteLiveUpdate(deps),
    list: new ListLiveCoverages(coverages),
    get: new GetLiveCoverage(coverages, media),
    getPublic: new GetPublicLiveCoverage(coverages, media, articles),
    sitemap: new ListLiveSitemapEntries(coverages),
  };
}

const START = { language: "ar" as const, title: "جلسة مجلس الأمة", slug: "assembly-session", pinnedSummary: "المجلس يناقش الميزانية الحين." };

describe("live coverage (spec 06 §4.2)", () => {
  it("StartLiveCoverage: public at once, refreshed, submitted to IndexNow, audited", async () => {
    const k = kit();
    const view = await k.start.execute(reporter, START);
    expect(view).toMatchObject({ status: "live", href: "/ar/live/assembly-session", startedAt: NOW.toISOString(), summaryUpdatedAt: NOW.toISOString() });
    expect(k.pages.tags).toEqual([`live:${view.id}`, "live-slug:assembly-session", "lives:ar"]);
    expect(k.indexNow.urls).toEqual(["https://site.test/ar/live/assembly-session"]);
    expect(k.audit.actions()).toEqual(["live_started"]);
  });

  it("StartLiveCoverage: a taken slug suggests the next free one; a bad slug or short title is refused", async () => {
    const k = kit();
    await k.start.execute(reporter, START);
    await expect(k.start.execute(reporter, START)).rejects.toMatchObject({ code: "LIVE_SLUG_TAKEN", meta: { suggestion: "assembly-session-2" } });
    await expect(k.start.execute(reporter, { ...START, slug: "جلسة" })).rejects.toMatchObject({ fieldErrors: { slug: ["invalid"] } });
    await expect(k.start.execute(reporter, { ...START, slug: "x-session", title: "قصير" })).rejects.toMatchObject({ fieldErrors: { title: ["invalid"] } });
    await expect(k.start.execute(reporter, { ...START, slug: "y-session", articleId: "01950000-0000-7000-8000-0000000000ff" })).rejects.toMatchObject({ fieldErrors: { articleId: ["invalid"] } });
  });

  it("StartLiveCoverage: pointing the banner needs `breaking`; it points the active banner, or starts one", async () => {
    const k = kit();
    await expect(k.start.execute(reporter, { ...START, pointBanner: true })).rejects.toMatchObject({ code: "PERMISSION_DENIED" });

    const first = await k.start.execute(owner, { ...START, pointBanner: true, bannerDurationHours: 3 });
    const [created] = k.alerts.rows;
    expect(created?.props).toMatchObject({ articleId: null, liveCoverageId: first.id, endsAt: hoursFromNow(3) });

    k.clock.advance(60_000);
    const second = await k.start.execute(owner, { ...START, slug: "assembly-vote", pointBanner: true });
    expect(k.alerts.rows).toHaveLength(1);
    expect(k.alerts.rows[0]?.props.liveCoverageId).toBe(second.id);
  });

  it("UpdateLiveCoverage: a changed summary moves 'Last updated'; a title-only edit doesn't", async () => {
    const k = kit();
    const { id } = await k.start.execute(reporter, START);
    k.clock.advance(60_000);
    expect((await k.update.execute(reporter, { id, title: "جلسة مجلس الأمة اليوم" })).summaryUpdatedAt).toBe(NOW.toISOString());
    k.clock.advance(60_000);
    const view = await k.update.execute(reporter, { id, pinnedSummary: "المجلس صوّت على الميزانية." });
    expect(view.summaryUpdatedAt).toBe(k.clock.now().toISOString());
    expect(view.updatedAt).toBe(k.clock.now().toISOString());
  });

  it("PostLiveUpdate: the same client id twice gives one update; a key update notifies; the photo's usage is recorded", async () => {
    const k = kit();
    const { id } = await k.start.execute(reporter, START);
    k.clock.advance(1000);
    const first = await k.post.execute(reporter, { coverageId: id, clientId: CLIENT_1, text: "بدأت الجلسة", imageId: "m-photo", isKey: true });
    const again = await k.post.execute(reporter, { coverageId: id, clientId: CLIENT_1, text: "بدأت الجلسة" });
    expect(first.created).toBe(true);
    expect(again).toEqual({ update: first.update, created: false });
    expect(k.coverages.updates.size).toBe(1);
    expect(first.update.image).toMatchObject({ id: "m-photo", alt: "صورة", credit: "KUNA" });
    expect(k.media.usage.get(first.update.id)).toEqual(["m-photo"]);
    expect(k.notifications.keyUpdates).toEqual([{ id: first.update.id, coverageId: id, language: "ar" }]);
    expect((await k.coverages.findById(id))?.props.updatedAt).toEqual(k.clock.now());
  });

  it("PostLiveUpdate: a photo still processing is accepted; a missing photo, audio, empty text or an unknown coverage is refused", async () => {
    const k = kit();
    const { id } = await k.start.execute(reporter, START);
    const { update } = await k.post.execute(reporter, { coverageId: id, clientId: CLIENT_2, text: "صورة من الموقع", imageId: "m-processing" });
    expect(update.image).toBeNull();
    expect(k.media.usage.get(update.id)).toEqual(["m-processing"]);
    await expect(k.post.execute(reporter, { coverageId: id, clientId: CLIENT_1, text: "نص", imageId: "m-missing" })).rejects.toMatchObject({ code: "MEDIA_NOT_FOUND", fieldErrors: { imageId: ["not_found"] } });
    await expect(k.post.execute(reporter, { coverageId: id, clientId: CLIENT_1, text: "نص", imageId: "m-audio" })).rejects.toMatchObject({ code: "MEDIA_TYPE_NOT_ALLOWED" });
    await expect(k.post.execute(reporter, { coverageId: id, clientId: CLIENT_1, text: "   " })).rejects.toMatchObject({ fieldErrors: { text: ["invalid"] } });
    await expect(k.post.execute(reporter, { coverageId: "01950000-0000-7000-8000-000000000099", clientId: CLIENT_1, text: "نص" })).rejects.toMatchObject({ code: "LIVE_NOT_FOUND" });
  });

  it("EditLiveUpdate and DeleteLiveUpdate: edit marks it edited; delete clears the photo's usage; both audited", async () => {
    const k = kit();
    const { id } = await k.start.execute(reporter, START);
    const { update } = await k.post.execute(reporter, { coverageId: id, clientId: CLIENT_1, text: "بدأت الجلسة", imageId: "m-photo" });
    k.clock.advance(60_000);
    const edited = await k.edit.execute(reporter, { coverageId: id, updateId: update.id, text: "بدأت الجلسة الساعة 10", imageId: null, isKey: true });
    expect(edited).toMatchObject({ text: "بدأت الجلسة الساعة 10", image: null, isKey: true, editedAt: k.clock.now().toISOString() });
    expect(k.media.usage.has(update.id)).toBe(false);
    await k.remove.execute(reporter, { coverageId: id, updateId: update.id });
    expect(k.coverages.updates.size).toBe(0);
    await expect(k.remove.execute(reporter, { coverageId: id, updateId: update.id })).rejects.toMatchObject({ code: "LIVE_UPDATE_NOT_FOUND" });
    expect(k.audit.actions()).toEqual(["live_started", "live_update_posted", "live_update_edited", "live_update_deleted"]);
  });

  it("EndLiveCoverage: hides the banner pointing to it by default, keeps it with hideBanner false; nothing changes after", async () => {
    const k = kit();
    const a = await k.start.execute(owner, { ...START, pointBanner: true });
    await k.end.execute(owner, { id: a.id });
    expect(k.alerts.rows[0]?.isActiveAt(k.clock.now())).toBe(false);

    k.clock.advance(60_000);
    const b = await k.start.execute(owner, { ...START, slug: "assembly-vote", pointBanner: true });
    const ended = await k.end.execute(owner, { id: b.id, hideBanner: false });
    expect(ended).toMatchObject({ status: "ended", endedAt: k.clock.now().toISOString() });
    expect((await k.alerts.findActive("ar", k.clock.now()))?.props.liveCoverageId).toBe(b.id);

    await expect(k.end.execute(owner, { id: b.id })).rejects.toMatchObject({ code: "LIVE_ENDED" });
    await expect(k.post.execute(owner, { coverageId: b.id, clientId: CLIENT_2, text: "بعد" })).rejects.toMatchObject({ code: "LIVE_ENDED" });
    await expect(k.update.execute(owner, { id: b.id, title: "عنوان جديد بعد" })).rejects.toMatchObject({ code: "LIVE_ENDED" });
  });

  it("EndLiveCoverage: hiding a banner that points here needs `breaking`; with none pointing, `live` is enough", async () => {
    const k = kit();
    const a = await k.start.execute(owner, { ...START, pointBanner: true });
    await expect(k.end.execute(reporter, { id: a.id })).rejects.toMatchObject({ code: "PERMISSION_DENIED" });
    expect((await k.end.execute(reporter, { id: a.id, hideBanner: false })).status).toBe("ended");
    const b = await k.start.execute(reporter, { ...START, slug: "other-session" });
    k.alerts.rows = [];
    await k.alerts.save(BreakingAlert.start({ id: "01950000-0000-7000-8000-0000000000e1", language: "ar", articleId: BREAKING_AR, liveCoverageId: null, length: {}, createdBy: "u-owner", now: k.clock.now() }));
    expect((await k.end.execute(reporter, { id: b.id })).status).toBe("ended");
  });

  it("reads: the console pages updates newest first with a cursor; the dashboard list counts them; permissions apply", async () => {
    const k = kit();
    const { id } = await k.start.execute(reporter, START);
    for (let n = 0; n < 52; n += 1) {
      await k.post.execute(reporter, { coverageId: id, clientId: `01950000-0000-7000-8000-${String(1000 + n).padStart(12, "0")}`, text: `تحديث ${n}` });
      if (n % 2) k.clock.advance(1000); // two updates share each time: the id breaks the tie
    }
    const firstPage = await k.get.execute(reporter, { id });
    expect(firstPage.updates).toHaveLength(50);
    expect(firstPage.hasOlder).toBe(true);
    expect(firstPage.updates[0]?.text).toBe("تحديث 51");
    const older = await k.get.execute(reporter, { id, before: firstPage.updates.at(-1)!.id });
    expect(older.updates.map((u) => u.text)).toEqual(["تحديث 1", "تحديث 0"]);
    expect(older.hasOlder).toBe(false);
    await expect(k.get.execute(reporter, { id, before: "01950000-0000-7000-8000-000000000099" })).rejects.toMatchObject({ fieldErrors: { before: ["invalid"] } });

    expect((await k.list.execute(reporter, {})).items[0]).toMatchObject({ id, updatesCount: 52 });
    await expect(k.list.execute(actorWith(["draft"]), {})).rejects.toMatchObject({ code: "PERMISSION_DENIED" });
  });

  it("GetPublicLiveCoverage: the view with its version; another language points there; an unknown slug is null", async () => {
    const k = kit();
    const { id } = await k.start.execute(reporter, { ...START, articleId: BREAKING_AR });
    await k.post.execute(reporter, { coverageId: id, clientId: CLIENT_1, text: "بدأت الجلسة" });
    const result = await k.getPublic.execute({ slug: "assembly-session", language: "ar" });
    expect(result && "live" in result && result.live).toMatchObject({ status: "live", version: NOW.toISOString(), hasOlder: false, article: { slug: `article-${BREAKING_AR}` } });
    expect(await k.getPublic.execute({ slug: "assembly-session", language: "en" })).toEqual({ otherLanguage: "ar" });
    expect(await k.getPublic.execute({ slug: "nothing-here", language: "ar" })).toBeNull();
    expect(await k.sitemap.execute({ language: "ar" })).toEqual([{ path: "/ar/live/assembly-session", lastModified: NOW.toISOString() }]);
  });
});
