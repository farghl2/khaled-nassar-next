import { TimelineEventIsLinkedError } from "../story-file-errors";
import { TimelineEvent } from "../timeline-event";

// 2026-12-04 13:00 in Kuwait.
const now = new Date("2026-12-04T10:00:00Z");
const later = new Date("2026-12-04T11:00:00Z");

const manual = (overrides: Partial<Parameters<typeof TimelineEvent.createManual>[0]> = {}) =>
  TimelineEvent.createManual({
    id: "e-1",
    storyFileId: "f-1",
    eventDate: "2026-12-01",
    textAr: "المجلس يقر القانون",
    sourceAr: "الجريدة الرسمية",
    position: 1,
    createdBy: "u-1",
    now,
    ...overrides,
  });

const linked = () => TimelineEvent.createLinked({ id: "e-2", storyFileId: "f-1", articleId: "a-1", position: 1, createdBy: "u-1", now });

describe("TimelineEvent (spec 05 §3.3)", () => {
  it("creates a manual event with its date, line and source", () => {
    const event = manual({ textEn: " The assembly   passes it ", sourceUrl: "https://example.com/gazette" });

    expect(event.isLinked).toBe(false);
    expect(event.props.textEn).toBe("The assembly passes it");
    expect(event.props.isKey).toBe(false);
    expect(event.props.isHidden).toBe(false);
  });

  it("needs a real date", () => {
    expect(() => manual({ eventDate: undefined })).toThrow(expect.objectContaining({ fieldErrors: { eventDate: ["required"] } }));
    expect(() => manual({ eventDate: "2026-02-30" })).toThrow(expect.objectContaining({ fieldErrors: { eventDate: ["required"] } }));
  });

  it("allows tomorrow (Kuwait time) and refuses two days ahead", () => {
    expect(() => manual({ eventDate: "2026-12-05" })).not.toThrow();
    expect(() => manual({ eventDate: "2026-12-06" })).toThrow(expect.objectContaining({ fieldErrors: { eventDate: ["future"] } }));
  });

  it("counts the Kuwait day, not the UTC one", () => {
    // 22:30 UTC on the 4th is already the 5th in Kuwait, so the 6th is "tomorrow".
    const lateEvening = new Date("2026-12-04T22:30:00Z");
    expect(() => manual({ eventDate: "2026-12-06", now: lateEvening })).not.toThrow();
  });

  it("needs a line in at least one language", () => {
    expect(() => manual({ textAr: null })).toThrow(expect.objectContaining({ fieldErrors: { textAr: ["required"] } }));
  });

  it("needs a source name or a link for each shown language", () => {
    expect(() => manual({ sourceAr: null })).toThrow(expect.objectContaining({ fieldErrors: { sourceAr: ["required"] } }));
    expect(() => manual({ textEn: "Passed", sourceAr: "الجريدة" })).toThrow(expect.objectContaining({ fieldErrors: { sourceEn: ["required"] } }));
    expect(() => manual({ textEn: "Passed", sourceAr: null, sourceUrl: "https://example.com" })).not.toThrow();
  });

  it("takes https links only", () => {
    expect(() => manual({ sourceUrl: "http://example.com" })).toThrow(expect.objectContaining({ fieldErrors: { sourceUrl: ["invalid"] } }));
    expect(() => manual({ sourceUrl: "not a link" })).toThrow(expect.objectContaining({ fieldErrors: { sourceUrl: ["invalid"] } }));
  });

  it("limits the line to 200 characters", () => {
    expect(() => manual({ textAr: "ق".repeat(201) })).toThrow(expect.objectContaining({ fieldErrors: { textAr: ["length"] } }));
  });

  it("reports a date change on edit", () => {
    const event = manual();
    expect(event.updateManual({ textAr: "نص جديد" }, later)).toEqual({ dateChanged: false });
    expect(event.updateManual({ eventDate: "2026-12-02" }, later)).toEqual({ dateChanged: true });
    expect(event.props.textAr).toBe("نص جديد");
  });

  it("creates a linked event without date, line or source", () => {
    const event = linked();
    expect(event.isLinked).toBe(true);
    expect(event.props.eventDate).toBeNull();
    expect(event.props.textAr).toBeNull();
  });

  it("lets a linked event change only its custom lines, key and hidden", () => {
    const event = linked();
    event.updateLinked({ textAr: "سطر خاص", isKey: true, isHidden: true }, later);
    expect(event.props).toMatchObject({ textAr: "سطر خاص", isKey: true, isHidden: true });

    event.updateLinked({ textAr: "" }, later);
    expect(event.props.textAr).toBeNull();

    expect(() => event.updateManual({ eventDate: "2026-12-01" }, later)).toThrow(expect.objectContaining({ code: "VALIDATION_FAILED" }));
    expect(() => manual().updateLinked({ isKey: true }, later)).toThrow(expect.objectContaining({ code: "VALIDATION_FAILED" }));
  });

  it("toggles key and hidden, and moves", () => {
    const event = manual();
    event.setKey(true, later);
    event.setHidden(true, later);
    event.moveTo(3, later);
    expect(event.props).toMatchObject({ isKey: true, isHidden: true, position: 3, updatedAt: later });
  });

  it("refuses to delete a linked event", () => {
    expect(() => linked().assertDeletable()).toThrow(TimelineEventIsLinkedError);
    expect(() => manual().assertDeletable()).not.toThrow();
  });
});
