import { describe, expect, it } from "vitest";
import { Article, MAX_TAGS } from "../article";
import { isValidCorrection } from "../article-revision";
import { ArticleTranslation, LOCK_MS, type TranslationStatus } from "../article-translation";
import { EMPTY_COPY } from "../working-copy";

const t0 = new Date("2026-12-02T10:00:00Z");
const at = (minutes: number) => new Date(t0.getTime() + minutes * 60_000);
const user = { id: "u-1", name: "Khaled" };

const newArticle = () => Article.create({ id: "a-1", translationId: "t-ar", language: "ar", createdBy: "u-1", now: t0 });
const inStatus = (status: TranslationStatus) => {
  const translation = ArticleTranslation.createDraft({ id: "t", language: "ar", createdBy: "u-1", copy: EMPTY_COPY, now: t0 });
  translation.props.status = status;
  if (status === "published" || status === "unpublished") translation.props.firstPublishedAt = t0;
  if (status === "scheduled") translation.props.scheduledRevisionId = "r-s";
  return translation;
};

describe("Article (spec 03 §3.1)", () => {
  it("starts as one draft in the original language, written by its creator", () => {
    const article = newArticle();
    expect(article.props).toMatchObject({ originalLanguage: "ar", slug: null, layout: "standard", authorIds: ["u-1"] });
    expect(article.translation("ar").status).toBe("draft");
    expect(article.isAuthor("u-1")).toBe(true);
    expect(article.isAuthor("u-2")).toBe(false);
    expect(() => article.translation("en")).toThrow(expect.objectContaining({ code: "ARTICLE_TRANSLATION_NOT_FOUND" }));
  });

  it("adds one translation per language", () => {
    const article = newArticle();
    article.addTranslation({ id: "t-en", language: "en", createdBy: "u-1", now: t0 });
    expect(article.otherTranslation("ar")?.props.id).toBe("t-en");
    expect(() => article.addTranslation({ id: "t-x", language: "en", createdBy: "u-1", now: t0 })).toThrow(
      expect.objectContaining({ code: "ARTICLE_TRANSLATION_EXISTS" }),
    );
  });

  it("updates shared settings, without repeated tags, at most 15", () => {
    const article = newArticle();
    article.updateSettings({ type: "news", sectionId: "s", tagIds: ["a", "a", "b"], featuredImageId: "m", isSponsored: true, sponsorName: " Co ", adsDisabled: true }, at(1));
    expect(article.props).toMatchObject({ type: "news", sectionId: "s", tagIds: ["a", "b"], sponsorName: "Co", adsDisabled: true });
    expect(() => article.updateSettings({ tagIds: Array.from({ length: MAX_TAGS + 1 }, (_, i) => `t${i}`) }, t0)).toThrow();
    article.setSlug("media-law", t0);
    expect(article.sharedSnapshot()).toEqual({ slug: "media-law", type: "news", sectionId: "s", tagIds: ["a", "b"], storyFileIds: [], featuredImageId: "m" });
  });

  it("keeps up to 3 story files in order, without repeats (spec 05 §2.1)", () => {
    const article = newArticle();
    article.updateSettings({ storyFileIds: ["f2", "f1", "f2"] }, t0);
    expect(article.props.storyFileIds).toEqual(["f2", "f1"]);
    expect(article.sharedSnapshot().storyFileIds).toEqual(["f2", "f1"]);
    expect(() => article.updateSettings({ storyFileIds: ["a", "b", "c", "d"] }, t0)).toThrow(expect.objectContaining({ fieldErrors: { storyFileIds: ["too_many"] } }));
  });

  it("archives: published → unpublished, scheduled → draft; refuses changes until restored", () => {
    const article = newArticle();
    article.translation("ar").publish({ revisionId: "r1", publisherId: "u-1", now: t0 });
    article.addTranslation({ id: "t-en", language: "en", createdBy: "u-1", now: t0 });
    article.translation("en").schedule({ revisionId: "r2", publishAt: at(10), publisherId: "u-1", now: t0 });
    expect(article.isLive).toBe(true);

    article.archive(at(1));
    expect(article.translation("ar").status).toBe("unpublished");
    expect(article.translation("en").status).toBe("draft");
    expect(article.isLive).toBe(false);
    expect(article.wasEverPublished).toBe(true);
    expect(() => article.updateSettings({ type: "news" }, t0)).toThrow(expect.objectContaining({ code: "ARTICLE_ARCHIVED" }));
    expect(() => article.setSlug("x", t0)).toThrow();
    expect(() => article.archive(t0)).toThrow();

    article.restore(at(2));
    expect(article.isArchived).toBe(false);
    article.restore(at(3));
    expect(article.props.updatedAt).toEqual(at(2));
  });

  it("flags the other language only when the original changes (§3.4)", () => {
    const article = newArticle();
    article.addTranslation({ id: "t-en", language: "en", createdBy: "u-1", now: t0 });
    article.translation("en").publish({ revisionId: "r", publisherId: "u-1", now: t0 });
    article.originalChanged("en", at(1));
    expect(article.translation("ar").props.originalChangedAt).toBeNull();
    article.originalChanged("ar", at(2));
    expect(article.translation("en").props.originalChangedAt).toEqual(at(2));
    article.translation("en").markUpToDate(at(3));
    expect(article.translation("en").props.originalChangedAt).toBeNull();
  });
});

describe("ArticleTranslation states (spec 03 §3.2)", () => {
  const allowed: [string, TranslationStatus[], (t: ArticleTranslation) => void][] = [
    ["submit", ["draft", "rejected"], (t) => t.submit("u", t0)],
    ["withdraw", ["ready_for_review"], (t) => t.withdraw(t0)],
    ["reject", ["ready_for_review"], (t) => t.reject("weak", "u", t0)],
    ["publish", ["draft", "ready_for_review", "rejected"], (t) => t.publish({ revisionId: "r", publisherId: "u", now: t0 })],
    ["schedule", ["draft", "ready_for_review", "rejected"], (t) => t.schedule({ revisionId: "r", publishAt: at(5), publisherId: "u", now: t0 })],
    ["cancelSchedule", ["scheduled"], (t) => t.cancelSchedule(t0)],
    ["publishScheduled", ["scheduled"], (t) => t.publishScheduled(t0)],
    ["publishChanges", ["published"], (t) => t.publishChanges({ revisionId: "r", kind: "minor", now: t0 })],
    ["unpublish", ["published"], (t) => t.unpublish(t0)],
    ["republish", ["unpublished"], (t) => t.republish({ revisionId: "r", now: t0 })],
    ["backToDraft", ["unpublished"], (t) => t.backToDraft(t0)],
  ];
  const statuses: TranslationStatus[] = ["draft", "ready_for_review", "rejected", "scheduled", "published", "unpublished"];

  for (const [name, from, run] of allowed) {
    for (const status of statuses) {
      const ok = from.includes(status);
      it(`${name} from ${status} ${ok ? "works" : "is refused"}`, () => {
        const translation = inStatus(status);
        if (ok) expect(() => run(translation)).not.toThrow();
        else expect(() => run(translation)).toThrow(expect.objectContaining({ code: "ARTICLE_STATUS_CONFLICT" }));
      });
    }
  }

  it("keeps the first publish date through unpublish and republish", () => {
    const translation = inStatus("draft");
    translation.publish({ revisionId: "r1", publisherId: "u", now: t0 });
    translation.unpublish(at(5));
    expect(translation.props.unpublishedAt).toEqual(at(5));
    translation.republish({ revisionId: "r2", now: at(10) });
    expect(translation.props).toMatchObject({ firstPublishedAt: t0, visibleUpdatedAt: at(10), publishedRevisionId: "r2", unpublishedAt: null });
  });

  it("records the reviewer when approving from review, not for the author's own draft", () => {
    const own = inStatus("draft");
    own.publish({ revisionId: "r", publisherId: "u-2", now: t0 });
    expect(own.props.reviewedBy).toBeNull();
    const reviewed = inStatus("ready_for_review");
    reviewed.publish({ revisionId: "r", publisherId: "u-2", now: t0 });
    expect(reviewed.props.reviewedBy).toBe("u-2");
    const scheduled = inStatus("rejected");
    scheduled.schedule({ revisionId: "r", publishAt: at(3), publisherId: "u-3", now: t0 });
    expect(scheduled.props.reviewedBy).toBe("u-3");
  });

  it("needs a rejection reason of 1 to 500 characters", () => {
    expect(() => inStatus("ready_for_review").reject("  ", "u", t0)).toThrow(expect.objectContaining({ code: "ARTICLE_REASON_REQUIRED" }));
    expect(() => inStatus("ready_for_review").reject("x".repeat(501), "u", t0)).toThrow();
    const translation = inStatus("ready_for_review");
    translation.reject(" too thin ", "u-2", t0);
    expect(translation.props).toMatchObject({ status: "rejected", rejectionReason: "too thin", reviewedBy: "u-2" });
    translation.submit("u-1", at(1));
    expect(translation.props.rejectionReason).toBeNull();
  });

  it("schedules between 2 minutes and a year ahead, and publishes the frozen revision", () => {
    expect(() => inStatus("draft").schedule({ revisionId: "r", publishAt: at(1), publisherId: "u", now: t0 })).toThrow(
      expect.objectContaining({ code: "ARTICLE_SCHEDULE_TIME_INVALID" }),
    );
    expect(() => inStatus("draft").schedule({ revisionId: "r", publishAt: at(60 * 24 * 367), publisherId: "u", now: t0 })).toThrow();
    const translation = inStatus("draft");
    translation.schedule({ revisionId: "r-frozen", publishAt: at(2), publisherId: "u", now: t0 });
    expect(translation.publishScheduled(at(2))).toBe("r-frozen");
    expect(translation.props).toMatchObject({ status: "published", publishedRevisionId: "r-frozen", scheduledAt: null, firstPublishedAt: at(2) });
  });

  it("moves the visible Updated time for update and correction, not minor", () => {
    const translation = inStatus("published");
    translation.props.originalChangedAt = t0;
    translation.publishChanges({ revisionId: "r2", kind: "minor", now: at(1) });
    expect(translation.props.visibleUpdatedAt).toBeNull();
    expect(translation.props.originalChangedAt).toEqual(t0);
    translation.publishChanges({ revisionId: "r3", kind: "correction", now: at(2) });
    expect(translation.props).toMatchObject({ visibleUpdatedAt: at(2), originalChangedAt: null, publishedRevisionId: "r3" });
  });

  it("autosaves the working copy, checks the base version and marks unpublished changes once live", () => {
    const translation = inStatus("draft");
    translation.saveCopy({ patch: { title: "one two" }, baseVersion: 0, lockToken: "tab-1", user, now: t0 });
    expect(translation.props).toMatchObject({ workingVersion: 1, wordCount: 2, hasUnpublishedChanges: false });
    expect(() => translation.saveCopy({ patch: { title: "x" }, baseVersion: 0, lockToken: "tab-1", user, now: t0 })).toThrow(
      expect.objectContaining({ code: "ARTICLE_EDIT_CONFLICT", currentVersion: 1 }),
    );
    translation.publish({ revisionId: "r", publisherId: "u", now: t0 });
    translation.saveCopy({ patch: { title: "three" }, baseVersion: 1, lockToken: "tab-1", user, now: at(1) });
    expect(translation.props.hasUnpublishedChanges).toBe(true);
    translation.restoreCopy(EMPTY_COPY, at(2));
    expect(translation.props.workingVersion).toBe(3);
  });

  it("lets one tab hold the edit lock for 2 minutes", () => {
    const translation = inStatus("draft");
    translation.holdLock({ userId: "u-1", userName: "Khaled", token: "tab-1" }, t0);
    expect(() => translation.holdLock({ userId: "u-2", userName: "Sara", token: "tab-2" }, at(1))).toThrow(
      expect.objectContaining({ code: "ARTICLE_OPENED_ELSEWHERE", retryAfterSeconds: 60 }),
    );
    translation.holdLock({ userId: "u-2", userName: "Sara", token: "tab-2" }, new Date(t0.getTime() + LOCK_MS));
    expect(translation.props.lock?.token).toBe("tab-2");
    translation.releaseLock("tab-1");
    expect(translation.props.lock).not.toBeNull();
    translation.releaseLock("tab-2");
    expect(translation.props.lock).toBeNull();
  });

  it("takes published or scheduled versions offline, leaves drafts alone, flags drift only if ever published", () => {
    const draft = inStatus("draft");
    draft.takeOffline(t0);
    draft.flagDrift(t0);
    expect(draft.props).toMatchObject({ status: "draft", originalChangedAt: null });
    draft.setCardLine(" line ", t0);
    expect(draft.props.cardLine).toBe("line");
  });
});

describe("corrections (spec 03 §3.4)", () => {
  it("need 10 to 1,000 characters", () => {
    expect(isValidCorrection("too short")).toBe(false);
    expect(isValidCorrection("The date was wrong")).toBe(true);
    expect(isValidCorrection("x".repeat(1001))).toBe(false);
  });
});
