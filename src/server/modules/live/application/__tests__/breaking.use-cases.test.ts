import { describe, expect, it } from "vitest";
import { BreakingAlert } from "../../domain/breaking-alert";
import {
  BREAKING_AR,
  BREAKING_BOTH,
  COVERAGE_AR,
  COVERAGE_ENDED,
  COVERAGE_EN,
  HOUR,
  NEWS_AR,
  NOW,
  breakingKit,
  breakingReporter,
  hoursFromNow,
  owner,
  writer,
  actorWith,
} from "./live-test-kit";

const ARTICLE_HREF = (id: string, language = "ar") => `/${language}/articles/article-${id}`;

describe("StartBreakingFromArticle (spec 06 §4.2, spec 03's BreakingAnnouncements.published)", () => {
  it("with no banner on, starts a 6-hour banner for the article, audits it and tells readers' notifications", async () => {
    const k = breakingKit();

    const alert = await k.start.execute({ articleId: BREAKING_AR, language: "ar", actorId: "u-breaking" });

    expect(alert?.props).toMatchObject({ language: "ar", articleId: BREAKING_AR, liveCoverageId: null, startsAt: NOW, endsAt: hoursFromNow(6), createdBy: "u-breaking" });
    expect(k.audit.entries).toEqual([
      expect.objectContaining({ actorId: "u-breaking", action: "breaking_started", entityType: "breaking_alert", entityId: alert!.id, details: expect.objectContaining({ articleId: BREAKING_AR, source: "article_published" }) }),
    ]);
    expect(k.notifications.started).toEqual([{ id: alert!.id, language: "ar", articleId: BREAKING_AR }]);
    expect(k.alerts.locks).toEqual(["ar"]);
  });

  it("with a banner on, ends it now and starts the new one now (newest wins), audited as replaced", async () => {
    const k = breakingKit();
    const first = await k.start.execute({ articleId: BREAKING_AR, language: "ar", actorId: "u-owner" });
    k.clock.advance(HOUR);

    const second = await k.start.execute({ articleId: BREAKING_BOTH, language: "ar", actorId: "u-breaking" });

    expect((await k.alerts.findById(first!.id))?.props.endsAt).toEqual(hoursFromNow(1));
    expect(second?.props.startsAt).toEqual(hoursFromNow(1));
    expect(k.audit.actions()).toEqual(["breaking_started", "breaking_replaced", "breaking_started"]);
    expect(k.audit.entries[1]).toMatchObject({ actorId: "u-breaking", entityId: first!.id, details: { replacedByArticleId: BREAKING_BOTH } });
    expect((await k.current.execute(owner, "ar"))?.articleId).toBe(BREAKING_BOTH);
  });

  it("leaves the other language's banner alone", async () => {
    const k = breakingKit();
    const english = await k.start.execute({ articleId: BREAKING_BOTH, language: "en", actorId: "u-owner" });
    await k.start.execute({ articleId: BREAKING_AR, language: "ar", actorId: "u-owner" });
    expect((await k.alerts.findById(english!.id))?.isActiveAt(NOW)).toBe(true);
  });

  it("a scheduled publish has no actor: the banner and its audit entry are the system's", async () => {
    const k = breakingKit();
    const alert = await k.start.execute({ articleId: BREAKING_AR, language: "ar", actorId: null });
    expect(alert?.props.createdBy).toBeNull();
    expect(k.audit.entries[0]?.actorId).toBeNull();
  });

  it("never throws: a failure is reported and answers null, so the article stays published", async () => {
    const k = breakingKit();
    k.alerts.save = async () => {
      throw new Error("database down");
    };

    await expect(k.start.execute({ articleId: BREAKING_AR, language: "ar", actorId: "u-owner" })).resolves.toBeNull();
    expect(k.failures.reports).toEqual([{ error: new Error("database down"), context: { action: "breaking_start_from_article", articleId: BREAKING_AR, language: "ar" } }]);
    expect(k.notifications.started).toEqual([]);
  });
});

describe("EndBreakingForArticle (spec 06 §4.2, spec 03's BreakingAnnouncements.withdrawn)", () => {
  it("ends only that article's banner in that language, audited by whoever changed the article", async () => {
    const k = breakingKit();
    const arabic = await k.start.execute({ articleId: BREAKING_BOTH, language: "ar", actorId: "u-owner" });
    const english = await k.start.execute({ articleId: BREAKING_BOTH, language: "en", actorId: "u-owner" });
    k.clock.advance(HOUR);

    await k.end.execute({ articleId: BREAKING_BOTH, language: "ar", actorId: "u-breaking" });

    expect((await k.alerts.findById(arabic!.id))?.props.endsAt).toEqual(hoursFromNow(1));
    expect((await k.alerts.findById(english!.id))?.isActiveAt(hoursFromNow(1))).toBe(true);
    expect(k.audit.entries.at(-1)).toMatchObject({ actorId: "u-breaking", action: "breaking_hidden", entityId: arabic!.id, details: { reason: "article_withdrawn" } });
  });

  it("does nothing when the banner shows another article, or has ended", async () => {
    const k = breakingKit();
    const other = await k.start.execute({ articleId: BREAKING_AR, language: "ar", actorId: "u-owner" });
    await k.end.execute({ articleId: BREAKING_BOTH, language: "ar", actorId: "u-owner" });
    expect((await k.alerts.findById(other!.id))?.isActiveAt(NOW)).toBe(true);

    k.clock.advance(6 * HOUR);
    await k.end.execute({ articleId: BREAKING_AR, language: "ar", actorId: "u-owner" });
    expect(k.audit.actions()).toEqual(["breaking_started"]);
  });

  it("never throws: a failure is reported", async () => {
    const k = breakingKit();
    k.alerts.findActiveByArticle = async () => {
      throw new Error("database down");
    };
    await expect(k.end.execute({ articleId: BREAKING_AR, language: "ar", actorId: null })).resolves.toBeUndefined();
    expect(k.failures.reports).toHaveLength(1);
  });
});

describe("ShowBreaking (spec 06 §4.2)", () => {
  it("shows a breaking article published in the language for the chosen hours, with its headline and link", async () => {
    const k = breakingKit();

    const view = await k.show.execute(breakingReporter, { language: "ar", articleId: BREAKING_AR, durationHours: 3 });

    expect(view).toEqual({
      id: expect.any(String),
      language: "ar",
      articleId: BREAKING_AR,
      liveCoverageId: null,
      headline: `Title ${BREAKING_AR}`,
      href: ARTICLE_HREF(BREAKING_AR),
      startsAt: NOW.toISOString(),
      endsAt: hoursFromNow(3).toISOString(),
      isActive: true,
      createdBy: { id: "u-breaking", name: "Reporter" },
    });
    expect(k.audit.entries).toEqual([expect.objectContaining({ actorId: "u-breaking", action: "breaking_started", details: expect.objectContaining({ source: "banner_screen" }) })]);
  });

  it("with a banner on and no replaceCurrent, refuses with BREAKING_ACTIVE and the current banner, changing nothing", async () => {
    const k = breakingKit();
    const current = await k.show.execute(owner, { language: "ar", articleId: BREAKING_AR });

    const refused = k.show.execute(owner, { language: "ar", articleId: BREAKING_BOTH });

    await expect(refused).rejects.toMatchObject({ code: "BREAKING_ACTIVE", meta: { current: expect.objectContaining({ id: current.id, headline: `Title ${BREAKING_AR}` }) } });
    expect(k.alerts.rows).toHaveLength(1);
    expect(k.audit.actions()).toEqual(["breaking_started"]);
  });

  it("with replaceCurrent, ends the current banner now and shows the new one", async () => {
    const k = breakingKit();
    const current = await k.show.execute(owner, { language: "ar", articleId: BREAKING_AR });
    k.clock.advance(HOUR);

    const next = await k.show.execute(owner, { language: "ar", articleId: BREAKING_BOTH, replaceCurrent: true, endsAt: hoursFromNow(10) });

    expect((await k.alerts.findById(current.id))?.props.endsAt).toEqual(hoursFromNow(1));
    expect(next).toMatchObject({ articleId: BREAKING_BOTH, startsAt: hoursFromNow(1).toISOString(), endsAt: hoursFromNow(10).toISOString() });
    expect(k.audit.actions()).toEqual(["breaking_started", "breaking_replaced", "breaking_started"]);
  });

  it("refuses a news article, an article not published in the language, an unknown article, or no target", async () => {
    const k = breakingKit();
    const invalid = (field: string) => expect.objectContaining({ code: "BREAKING_TARGET_INVALID", fieldErrors: { [field]: ["invalid_target"] } });
    await expect(k.show.execute(owner, { language: "ar", articleId: NEWS_AR })).rejects.toEqual(invalid("articleId"));
    await expect(k.show.execute(owner, { language: "en", articleId: BREAKING_AR })).rejects.toEqual(invalid("articleId"));
    await expect(k.show.execute(owner, { language: "ar", articleId: "01950000-0000-7000-8000-0000000000ff" })).rejects.toEqual(invalid("articleId"));
    await expect(k.show.execute(owner, { language: "ar" })).rejects.toMatchObject({ code: "BREAKING_TARGET_INVALID" });
    expect(k.alerts.rows).toEqual([]);
  });

  it("points to a live coverage that is live in the language: its title when there is no article, and its page as the link", async () => {
    const k = breakingKit();
    const view = await k.show.execute(owner, { language: "ar", liveCoverageId: COVERAGE_AR });
    expect(view).toMatchObject({ articleId: null, liveCoverageId: COVERAGE_AR, headline: "جلسة مجلس الوزراء", href: "/ar/live/council-session" });

    await expect(k.show.execute(owner, { language: "ar", liveCoverageId: COVERAGE_ENDED, replaceCurrent: true })).rejects.toMatchObject({ code: "BREAKING_TARGET_INVALID", fieldErrors: { liveCoverageId: ["invalid_target"] } });
    await expect(k.show.execute(owner, { language: "ar", liveCoverageId: COVERAGE_EN, replaceCurrent: true })).rejects.toMatchObject({ code: "BREAKING_TARGET_INVALID" });
  });

  it("refuses a bad duration", async () => {
    const k = breakingKit();
    await expect(k.show.execute(owner, { language: "ar", articleId: BREAKING_AR, durationHours: 5 })).rejects.toMatchObject({ code: "BREAKING_DURATION_INVALID" });
    await expect(k.show.execute(owner, { language: "ar", articleId: BREAKING_AR, endsAt: hoursFromNow(73) })).rejects.toMatchObject({ code: "BREAKING_DURATION_INVALID" });
  });

  it("needs breaking", async () => {
    await expect(breakingKit().show.execute(writer, { language: "ar", articleId: BREAKING_AR })).rejects.toMatchObject({ code: "PERMISSION_DENIED" });
  });
});

describe("ChangeBreaking and HideBreaking (spec 06 §4.2)", () => {
  it("changes the end with a chip from now, audited with the old and new values", async () => {
    const k = breakingKit();
    const shown = await k.show.execute(owner, { language: "ar", articleId: BREAKING_AR });
    k.clock.advance(2 * HOUR);

    const changed = await k.change.execute(breakingReporter, shown.id, { durationHours: 12 });

    expect(changed.endsAt).toBe(hoursFromNow(14).toISOString());
    expect(k.audit.entries.at(-1)).toMatchObject({
      actorId: "u-breaking",
      action: "breaking_changed",
      details: { before: { endsAt: hoursFromNow(6).toISOString() }, after: { endsAt: hoursFromNow(14).toISOString() } },
    });
  });

  it("points an active banner to a live coverage and back", async () => {
    const k = breakingKit();
    const shown = await k.show.execute(owner, { language: "ar", articleId: BREAKING_AR });
    expect(await k.change.execute(owner, shown.id, { liveCoverageId: COVERAGE_AR })).toMatchObject({ liveCoverageId: COVERAGE_AR, href: "/ar/live/council-session", headline: `Title ${BREAKING_AR}` });
    expect(await k.change.execute(owner, shown.id, { liveCoverageId: null })).toMatchObject({ liveCoverageId: null, href: ARTICLE_HREF(BREAKING_AR) });
    await expect(k.change.execute(owner, shown.id, { liveCoverageId: COVERAGE_EN })).rejects.toMatchObject({ code: "BREAKING_TARGET_INVALID" });
  });

  it("refuses an unknown banner, an ended one, a bad duration and people without breaking", async () => {
    const k = breakingKit();
    const shown = await k.show.execute(owner, { language: "ar", articleId: BREAKING_AR });
    await expect(k.change.execute(owner, "01950000-0000-7000-8000-0000000000ff", { durationHours: 1 })).rejects.toMatchObject({ code: "BREAKING_NOT_FOUND" });
    await expect(k.change.execute(owner, shown.id, { durationHours: 7 })).rejects.toMatchObject({ code: "BREAKING_DURATION_INVALID" });
    await expect(k.change.execute(writer, shown.id, { durationHours: 1 })).rejects.toMatchObject({ code: "PERMISSION_DENIED" });
    k.clock.advance(6 * HOUR);
    await expect(k.change.execute(owner, shown.id, { durationHours: 1 })).rejects.toMatchObject({ code: "BREAKING_NOT_ACTIVE" });
  });

  it("hides now: the banner ends, is audited, and a second hide is refused", async () => {
    const k = breakingKit();
    const shown = await k.show.execute(owner, { language: "ar", articleId: BREAKING_AR });
    k.clock.advance(HOUR);

    const hidden = await k.hide.execute(breakingReporter, shown.id);

    expect(hidden).toMatchObject({ isActive: false, endsAt: hoursFromNow(1).toISOString() });
    expect(k.audit.entries.at(-1)).toMatchObject({ actorId: "u-breaking", action: "breaking_hidden", details: { reason: "hidden_by_staff" } });
    expect(await k.current.execute(owner, "ar")).toBeNull();
    await expect(k.hide.execute(owner, shown.id)).rejects.toMatchObject({ code: "BREAKING_NOT_ACTIVE" });
    await expect(k.hide.execute(owner, "01950000-0000-7000-8000-0000000000ff")).rejects.toMatchObject({ code: "BREAKING_NOT_FOUND" });
    await expect(k.hide.execute(writer, shown.id)).rejects.toMatchObject({ code: "PERMISSION_DENIED" });
  });
});

describe("GetCurrentBreaking and ListBreakingHistory (spec 06 §4.2)", () => {
  it("answers the banner on now per language, or null", async () => {
    const k = breakingKit();
    await k.start.execute({ articleId: BREAKING_AR, language: "ar", actorId: null });
    expect(await k.current.execute(owner, "ar")).toMatchObject({ articleId: BREAKING_AR, isActive: true, createdBy: null });
    expect(await k.current.execute(owner, "en")).toBeNull();
    await expect(k.current.execute(writer, "ar")).rejects.toMatchObject({ code: "PERMISSION_DENIED" });
    // Publishers see it too: the publish screens warn that publishing replaces it (§2.5).
    expect(await k.current.execute(actorWith(["publish"], "u-publisher"), "ar")).toMatchObject({ articleId: BREAKING_AR });
  });

  it("lists every banner newest first, ended ones included, filtered by language, with the total", async () => {
    const k = breakingKit();
    await k.start.execute({ articleId: BREAKING_AR, language: "ar", actorId: "u-owner" });
    k.clock.advance(HOUR);
    await k.start.execute({ articleId: BREAKING_BOTH, language: "ar", actorId: "u-owner" });
    await k.start.execute({ articleId: BREAKING_BOTH, language: "en", actorId: "u-owner" });

    const arabic = await k.history.execute(owner, { language: "ar", page: 1, pageSize: 20 });
    expect(arabic.items.map((item) => [item.articleId, item.isActive])).toEqual([
      [BREAKING_BOTH, true],
      [BREAKING_AR, false],
    ]);
    expect(arabic.meta).toEqual({ page: 1, pageSize: 20, total: 2 });
    expect((await k.history.execute(owner, { page: 1, pageSize: 20 })).meta.total).toBe(3);
    await expect(k.history.execute(writer, { page: 1, pageSize: 20 })).rejects.toMatchObject({ code: "PERMISSION_DENIED" });
  });
});

describe("GetPublicBreaking (spec 06 §4.2, ADR 016)", () => {
  it("answers the active banner with the article's published title, link, first publish time and end", async () => {
    const k = breakingKit();
    const alert = await k.start.execute({ articleId: BREAKING_AR, language: "ar", actorId: "u-owner" });
    expect(await k.getPublic.execute({ language: "ar" })).toEqual({
      id: alert!.id,
      headline: `Title ${BREAKING_AR}`,
      href: ARTICLE_HREF(BREAKING_AR),
      publishedAt: "2026-12-13T08:00:00.000Z",
      endsAt: hoursFromNow(6).toISOString(),
    });
    expect(await k.getPublic.execute({ language: "en" })).toBeNull();
  });

  it("answers null once the banner has ended by time, with no job run and nothing written", async () => {
    const k = breakingKit();
    await k.start.execute({ articleId: BREAKING_AR, language: "ar", actorId: "u-owner" });
    const auditBefore = k.audit.entries.length;
    k.clock.advance(6 * HOUR);
    expect(await k.getPublic.execute({ language: "ar" })).toBeNull();
    expect(k.audit.entries).toHaveLength(auditBefore);
    expect(k.alerts.rows[0]?.props.endsAt).toEqual(hoursFromNow(6));
  });

  it("answers null when the article is no longer published in that language", async () => {
    const k = breakingKit();
    await k.start.execute({ articleId: BREAKING_AR, language: "ar", actorId: "u-owner" });
    k.articles.unpublish(BREAKING_AR, "ar");
    expect(await k.getPublic.execute({ language: "ar" })).toBeNull();
  });

  it("uses the coverage title with no article, and links to a live coverage while it is live", async () => {
    const k = breakingKit();
    k.alerts.rows.push(
      new BreakingAlert({ id: "a-cov", language: "ar", articleId: null, liveCoverageId: COVERAGE_AR, startsAt: NOW, endsAt: hoursFromNow(6), createdBy: null }),
      new BreakingAlert({ id: "a-both", language: "en", articleId: BREAKING_BOTH, liveCoverageId: COVERAGE_EN, startsAt: NOW, endsAt: hoursFromNow(6), createdBy: null }),
    );
    expect(await k.getPublic.execute({ language: "ar" })).toMatchObject({ headline: "جلسة مجلس الوزراء", href: "/ar/live/council-session", publishedAt: NOW.toISOString() });
    expect(await k.getPublic.execute({ language: "en" })).toMatchObject({ headline: `Title ${BREAKING_BOTH}`, href: "/en/live/council-session-en" });

    k.coverages.rows = k.coverages.rows.map((row) => (row.id === COVERAGE_EN ? { ...row, status: "ended" as const } : row));
    expect(await k.getPublic.execute({ language: "en" })).toMatchObject({ href: ARTICLE_HREF(BREAKING_BOTH, "en") });
  });
});

describe("SearchBreakingArticles (spec 06 §8.2)", () => {
  it("finds only breaking articles published in the language, newest first, for people with breaking", async () => {
    const k = breakingKit();
    expect((await k.searchArticles.execute(owner, { language: "ar", q: "" })).map((article) => article.articleId)).toEqual([BREAKING_BOTH, BREAKING_AR]);
    expect((await k.searchArticles.execute(owner, { language: "en", q: "" })).map((article) => article.articleId)).toEqual([BREAKING_BOTH]);
    await expect(k.searchArticles.execute(writer, { language: "ar", q: "" })).rejects.toMatchObject({ code: "PERMISSION_DENIED" });
  });
});
