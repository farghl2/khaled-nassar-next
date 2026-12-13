import { describe, expect, it } from "vitest";
import { BriefDate } from "../brief-date";
import { DailyBrief } from "../daily-brief";

const created = new Date("2026-12-01T15:00:00Z");
const item = (n: number) => ({ whatHappened: `What happened ${n}`, whyItMatters: `Why it matters ${n}` });
const items = (count: number) => Array.from({ length: count }, (_, index) => item(index + 1));

/** A brief for 2 December 2026 (Kuwait), created the afternoon before. */
function brief(itemCount = 3): DailyBrief {
  const made = DailyBrief.create({ id: "b-1", language: "ar", briefDate: BriefDate.of("2026-12-02"), createdBy: "u-1", now: created });
  if (itemCount > 0) made.replaceItems(items(itemCount), created);
  return made;
}

describe("DailyBrief (spec 06 §3.1)", () => {
  it("starts as an empty draft whose version is its updatedAt", () => {
    const made = DailyBrief.create({ id: "b-1", language: "en", briefDate: BriefDate.of("2026-12-02"), createdBy: "u-1", now: created });
    expect(made.props).toMatchObject({ status: "draft", items: [], scheduledAt: null, publishedAt: null, audioMediaId: null });
    expect(made.version).toBe(created.toISOString());
  });

  it("keeps items in order with positions 1..n and refuses a 6th item", () => {
    const made = brief(0);
    made.replaceItems([...items(5)], created);
    expect(made.props.items.map((i) => i.props.position)).toEqual([1, 2, 3, 4, 5]);
    expect(() => made.replaceItems(items(6), created)).toThrow(expect.objectContaining({ code: "BRIEF_ITEM_COUNT" }));
    made.replaceItems([item(9)], created);
    expect(made.props.items.map((i) => i.props.whatHappened)).toEqual(["What happened 9"]);
  });

  it("schedules and publishes only with 3 to 5 items", () => {
    const now = new Date("2026-12-01T16:00:00Z");
    const at = new Date("2026-12-02T04:00:00Z");
    expect(() => brief(2).schedule(at, now)).toThrow(expect.objectContaining({ code: "BRIEF_ITEM_COUNT" }));
    expect(() => brief(2).publish(now)).toThrow(expect.objectContaining({ code: "BRIEF_ITEM_COUNT" }));
    expect(brief(3).schedule(at, now)).toBeUndefined();
    const five = brief(5);
    five.publish(now);
    expect(five.props).toMatchObject({ status: "published", publishedAt: now });
  });

  it("schedules a future time on the brief's day, or from 18:00 the evening before", () => {
    const now = new Date("2026-12-01T12:00:00Z");
    expect(() => brief().schedule(new Date("2026-12-01T11:00:00Z"), now)).toThrow(expect.objectContaining({ code: "BRIEF_SCHEDULE_INVALID" }));
    expect(() => brief().schedule(new Date("2026-12-03T04:00:00Z"), now)).toThrow(expect.objectContaining({ code: "BRIEF_SCHEDULE_INVALID" }));
    // 17:59 and 18:00 Kuwait time on 1 December.
    expect(() => brief().schedule(new Date("2026-12-01T14:59:00Z"), now)).toThrow(expect.objectContaining({ code: "BRIEF_SCHEDULE_INVALID" }));
    const evening = brief();
    evening.schedule(new Date("2026-12-01T15:00:00Z"), now);
    expect(evening.props).toMatchObject({ status: "scheduled", scheduledAt: new Date("2026-12-01T15:00:00Z") });
    // Rescheduling a scheduled brief is allowed; a published one is not.
    evening.schedule(new Date("2026-12-02T04:00:00Z"), now);
    expect(evening.props.scheduledAt).toEqual(new Date("2026-12-02T04:00:00Z"));
    const published = brief();
    published.publish(now);
    expect(() => published.schedule(new Date("2026-12-02T04:00:00Z"), now)).toThrow(expect.objectContaining({ code: "BRIEF_WRONG_STATE" }));
  });

  it("is public once published, or scheduled and its time has come", () => {
    const at = new Date("2026-12-02T04:00:00Z");
    const scheduled = brief();
    scheduled.schedule(at, created);
    expect(scheduled.isPublicAt(new Date(at.getTime() - 1000))).toBe(false);
    expect(scheduled.isPublicAt(at)).toBe(true);
    expect(scheduled.effectiveStatus(at)).toBe("published");
    expect(scheduled.effectiveStatus(new Date(at.getTime() - 1000))).toBe("scheduled");
    expect(brief().isPublicAt(at)).toBe(false);
    expect(scheduled.isLateAt(new Date(at.getTime() + 5 * 60 * 1000))).toBe(false);
    expect(scheduled.isLateAt(new Date(at.getTime() + 5 * 60 * 1000 + 1))).toBe(true);
  });

  it("publishDue publishes a due scheduled brief once, at its scheduled time", () => {
    const at = new Date("2026-12-02T04:00:00Z");
    const scheduled = brief();
    scheduled.schedule(at, created);
    expect(scheduled.publishDue(new Date(at.getTime() - 1))).toBe(false);
    const later = new Date("2026-12-02T04:03:00Z");
    expect(scheduled.publishDue(later)).toBe(true);
    expect(scheduled.props).toMatchObject({ status: "published", publishedAt: at, updatedAt: later });
    expect(scheduled.publishDue(later)).toBe(false);
    expect(brief().publishDue(later)).toBe(false);
  });

  it("cancels a schedule that isn't due yet, and only a schedule", () => {
    const at = new Date("2026-12-02T04:00:00Z");
    const scheduled = brief();
    scheduled.schedule(at, created);
    expect(() => scheduled.cancelSchedule(at)).toThrow(expect.objectContaining({ code: "BRIEF_WRONG_STATE" }));
    scheduled.cancelSchedule(created);
    expect(scheduled.props).toMatchObject({ status: "draft", scheduledAt: null });
    expect(() => scheduled.cancelSchedule(created)).toThrow(expect.objectContaining({ code: "BRIEF_WRONG_STATE" }));
  });

  it("keeps a published brief at 3 to 5 items when edited, and unpublishes back to a draft", () => {
    const published = brief(3);
    published.publish(created);
    expect(() => published.replaceItems(items(2), created)).toThrow(expect.objectContaining({ code: "BRIEF_ITEM_COUNT" }));
    published.replaceItems(items(4), created);
    published.unpublish(created);
    expect(published.props).toMatchObject({ status: "draft", publishedAt: null, scheduledAt: null });
    expect(() => published.unpublish(created)).toThrow(expect.objectContaining({ code: "BRIEF_WRONG_STATE" }));
    expect(() => published.publish(created)).not.toThrow();
    expect(() => published.publish(created)).toThrow(expect.objectContaining({ code: "BRIEF_WRONG_STATE" }));
  });

  it("can't be deleted once readers can see it; drafts and scheduled briefs not yet due can", () => {
    expect(() => brief().assertDeletable(created)).not.toThrow();
    const published = brief();
    published.publish(created);
    expect(() => published.assertDeletable(created)).toThrow(expect.objectContaining({ code: "BRIEF_PUBLISHED" }));
    const scheduled = brief();
    const at = new Date("2026-12-02T04:00:00Z");
    scheduled.schedule(at, created);
    expect(() => scheduled.assertDeletable(created)).not.toThrow();
    expect(() => scheduled.assertDeletable(at)).toThrow(expect.objectContaining({ code: "BRIEF_PUBLISHED" }));
  });

  it("sets and clears the audio, moving the version", () => {
    const made = brief();
    const later = new Date("2026-12-01T16:00:00Z");
    made.setAudio("m-1", later);
    expect(made.props.audioMediaId).toBe("m-1");
    expect(made.version).toBe(later.toISOString());
    made.setAudio(null, later);
    expect(made.props.audioMediaId).toBeNull();
  });
});
