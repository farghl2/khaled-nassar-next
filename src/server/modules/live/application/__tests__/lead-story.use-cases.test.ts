import { describe, expect, it } from "vitest";
import { ENGLISH_ONLY, HOUR, NEWER, NOW, OLDER, hoursFromNow, liveKit, navEditor, owner, writer } from "./live-test-kit";

const ARTICLE_OLDER = { articleId: OLDER, slug: `article-${OLDER}`, title: `Title ${OLDER}`, publishedAt: "2026-12-12T08:00:00.000Z" };
const ARTICLE_NEWER = { articleId: NEWER, slug: `article-${NEWER}`, title: `Title ${NEWER}`, publishedAt: "2026-12-12T09:00:00.000Z" };

describe("PinLeadStory (spec 06 §4.2)", () => {
  it("pins an article published in the language for a time, audits it and refreshes that language's lead story", async () => {
    const k = liveKit();

    const view = await k.pin.execute(navEditor, { language: "ar", articleId: OLDER, pinnedUntil: hoursFromNow(6) });

    expect(view).toEqual({ language: "ar", articleId: OLDER, pinnedUntil: hoursFromNow(6).toISOString(), inEffect: true, article: ARTICLE_OLDER });
    expect((await k.pins.current("ar"))?.props).toEqual({ language: "ar", articleId: OLDER, pinnedUntil: hoursFromNow(6), pinnedBy: navEditor.id, createdAt: NOW });
    expect(k.audit.entries).toEqual([
      {
        actorId: navEditor.id,
        action: "home_pin_set",
        entityType: "home_pin",
        entityId: OLDER,
        details: { language: "ar", articleId: OLDER, pinnedUntil: hoursFromNow(6).toISOString(), previous: null },
      },
    ]);
    expect(k.pages.tags).toEqual(["home-pin:ar"]);
  });

  it("replaces the language's pin, keeps the previous one in the audit entry, and leaves the other language alone", async () => {
    const k = liveKit();
    await k.pin.execute(navEditor, { language: "en", articleId: ENGLISH_ONLY, pinnedUntil: null });
    await k.pin.execute(navEditor, { language: "ar", articleId: OLDER, pinnedUntil: null });

    await k.pin.execute(navEditor, { language: "ar", articleId: NEWER, pinnedUntil: hoursFromNow(24) });

    expect((await k.pins.current("ar"))?.props.articleId).toBe(NEWER);
    expect((await k.pins.current("en"))?.props.articleId).toBe(ENGLISH_ONLY);
    expect(k.audit.entries.at(-1)?.details).toMatchObject({ previous: { articleId: OLDER, pinnedUntil: null } });
    expect(k.pages.tags).toEqual(["home-pin:en", "home-pin:ar", "home-pin:ar"]);
  });

  it("refuses an article not published in that language, before checking the duration", async () => {
    const k = liveKit();
    const invalid = expect.objectContaining({ code: "LEAD_STORY_TARGET_INVALID", fieldErrors: { articleId: ["not_published"] } });

    await expect(k.pin.execute(navEditor, { language: "en", articleId: NEWER, pinnedUntil: null })).rejects.toEqual(invalid);
    await expect(k.pin.execute(navEditor, { language: "ar", articleId: "01950000-0000-7000-8000-0000000000ff", pinnedUntil: hoursFromNow(0) })).rejects.toEqual(invalid);
    expect(k.pins.rows.size).toBe(0);
    expect(k.audit.entries).toEqual([]);
    expect(k.pages.tags).toEqual([]);
  });

  it("refuses an end under 1 hour or over 7 days away", async () => {
    const k = liveKit();
    const invalid = expect.objectContaining({ code: "LEAD_STORY_DURATION_INVALID" });

    await expect(k.pin.execute(navEditor, { language: "ar", articleId: OLDER, pinnedUntil: hoursFromNow(0.5) })).rejects.toEqual(invalid);
    await expect(k.pin.execute(navEditor, { language: "ar", articleId: OLDER, pinnedUntil: hoursFromNow(7 * 24 + 1) })).rejects.toEqual(invalid);
    expect(k.pins.rows.size).toBe(0);
  });

  it("needs siteNav", async () => {
    const k = liveKit();
    await expect(k.pin.execute(writer, { language: "ar", articleId: OLDER, pinnedUntil: null })).rejects.toMatchObject({ code: "PERMISSION_DENIED" });
  });
});

describe("RemoveLeadStoryPin (spec 06 §4.2)", () => {
  it("removes the language's pin, audits it and refreshes; removing again does nothing", async () => {
    const k = liveKit();
    await k.pin.execute(owner, { language: "ar", articleId: OLDER, pinnedUntil: hoursFromNow(12) });
    await k.pin.execute(owner, { language: "en", articleId: ENGLISH_ONLY, pinnedUntil: null });
    k.pages.tags = [];

    await k.remove.execute(navEditor, "ar");
    await k.remove.execute(navEditor, "ar");

    expect(await k.pins.current("ar")).toBeNull();
    expect((await k.pins.current("en"))?.props.articleId).toBe(ENGLISH_ONLY);
    expect(k.audit.actions()).toEqual(["home_pin_set", "home_pin_set", "home_pin_removed"]);
    expect(k.audit.entries.at(-1)).toMatchObject({
      actorId: navEditor.id,
      entityType: "home_pin",
      entityId: OLDER,
      details: { language: "ar", articleId: OLDER, pinnedUntil: hoursFromNow(12).toISOString() },
    });
    expect(k.pages.tags).toEqual(["home-pin:ar"]);
  });

  it("needs siteNav", async () => {
    await expect(liveKit().remove.execute(writer, "ar")).rejects.toMatchObject({ code: "PERMISSION_DENIED" });
  });
});

describe("GetLeadStoryPins (spec 06 §4.2)", () => {
  it("lists each language's pin with its article and whether it is in effect now", async () => {
    const k = liveKit();
    await k.pin.execute(owner, { language: "ar", articleId: OLDER, pinnedUntil: hoursFromNow(6) });
    await k.pin.execute(owner, { language: "en", articleId: OLDER, pinnedUntil: null });

    expect(await k.getPins.execute(navEditor)).toEqual([
      { language: "ar", articleId: OLDER, pinnedUntil: hoursFromNow(6).toISOString(), inEffect: true, article: ARTICLE_OLDER },
      { language: "en", articleId: OLDER, pinnedUntil: null, inEffect: true, article: ARTICLE_OLDER },
    ]);
  });

  it("shows an ended pin and a pin whose article was unpublished as not in effect", async () => {
    const k = liveKit();
    await k.pin.execute(owner, { language: "ar", articleId: OLDER, pinnedUntil: hoursFromNow(6) });
    await k.pin.execute(owner, { language: "en", articleId: OLDER, pinnedUntil: null });
    k.articles.unpublish(OLDER, "en");
    k.clock.advance(6 * HOUR);

    const [ar, en] = await k.getPins.execute(navEditor);
    expect(ar).toMatchObject({ language: "ar", inEffect: false, article: ARTICLE_OLDER });
    expect(en).toMatchObject({ language: "en", inEffect: false, article: null });
  });

  it("is empty with nothing pinned, and needs siteNav", async () => {
    const k = liveKit();
    expect(await k.getPins.execute(navEditor)).toEqual([]);
    await expect(k.getPins.execute(writer)).rejects.toMatchObject({ code: "PERMISSION_DENIED" });
  });
});

describe("GetPublicLeadStory (spec 06 §4.2, ADR 016)", () => {
  it("shows the newest published article in the language when nothing is pinned", async () => {
    const k = liveKit();
    expect(await k.getPublic.execute({ language: "ar" })).toEqual({ article: ARTICLE_NEWER, isPinned: false, nextChangeAt: null });
  });

  it("shows the pin while it is in effect, with its end as the next change", async () => {
    const k = liveKit();
    await k.pin.execute(owner, { language: "ar", articleId: OLDER, pinnedUntil: hoursFromNow(6) });

    expect(await k.getPublic.execute({ language: "ar" })).toEqual({ article: ARTICLE_OLDER, isPinned: true, nextChangeAt: hoursFromNow(6).toISOString() });
    k.clock.advance(6 * HOUR - 1000);
    expect((await k.getPublic.execute({ language: "ar" })).isPinned).toBe(true);
  });

  it("falls back to the newest article at the pin's end, with no job run and nothing written", async () => {
    const k = liveKit();
    await k.pin.execute(owner, { language: "ar", articleId: OLDER, pinnedUntil: hoursFromNow(6) });
    k.clock.advance(6 * HOUR);

    expect(await k.getPublic.execute({ language: "ar" })).toEqual({ article: ARTICLE_NEWER, isPinned: false, nextChangeAt: null });
    expect(k.pins.rows.size).toBe(1);
  });

  it("falls back when the pinned article is no longer published in that language", async () => {
    const k = liveKit();
    await k.pin.execute(owner, { language: "ar", articleId: OLDER, pinnedUntil: null });
    k.articles.unpublish(OLDER, "ar");

    expect(await k.getPublic.execute({ language: "ar" })).toEqual({ article: ARTICLE_NEWER, isPinned: false, nextChangeAt: null });
  });

  it("keeps a pin with no end in effect, with nothing due to change", async () => {
    const k = liveKit();
    await k.pin.execute(owner, { language: "ar", articleId: OLDER, pinnedUntil: null });
    k.clock.advance(30 * 24 * HOUR);
    expect(await k.getPublic.execute({ language: "ar" })).toEqual({ article: ARTICLE_OLDER, isPinned: true, nextChangeAt: null });
  });

  it("has no article before anything is published in the language", async () => {
    const k = liveKit();
    k.articles.rows = [];
    expect(await k.getPublic.execute({ language: "en" })).toEqual({ article: null, isPinned: false, nextChangeAt: null });
  });
});

describe("SearchLeadStoryArticles (spec 06 §8.2)", () => {
  it("finds published articles in the language, newest first", async () => {
    const k = liveKit();
    expect(await k.search.execute(navEditor, { language: "ar", q: "" })).toEqual([ARTICLE_NEWER, ARTICLE_OLDER]);
    expect((await k.search.execute(navEditor, { language: "en", q: "" })).map((a) => a.articleId)).toEqual([ENGLISH_ONLY, OLDER]);
    expect((await k.search.execute(navEditor, { language: "ar", q: OLDER.slice(-4) })).map((a) => a.articleId)).toEqual([OLDER]);
  });

  it("with an article id, answers only that article, and only if it is published in the language", async () => {
    const k = liveKit();
    expect(await k.search.execute(navEditor, { language: "ar", q: "", articleId: OLDER })).toEqual([ARTICLE_OLDER]);
    expect(await k.search.execute(navEditor, { language: "en", q: "", articleId: NEWER })).toEqual([]);
  });

  it("needs siteNav", async () => {
    await expect(liveKit().search.execute(writer, { language: "ar", q: "" })).rejects.toMatchObject({ code: "PERMISSION_DENIED" });
  });
});
