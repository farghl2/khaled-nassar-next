import { describe, expect, it } from "vitest";
import { InvalidInboxTransitionError } from "@/server/platform/inbox/inbox-status";
import { ProofreadingRequest, type ProofreadingRequestFields } from "../proofreading-request";
import { requestCutoffs, sampleCutoff } from "../retention";
import { WorksFieldError } from "../works-errors";

const now = new Date("2026-12-18T10:00:00Z");
const fields = (overrides: Partial<ProofreadingRequestFields> = {}): ProofreadingRequestFields => ({
  name: "منى",
  contact: "99887766",
  bookTitle: "ذاكرة الملح",
  bookLanguage: "ar",
  kinds: ["proofreading"],
  language: "ar",
  ...overrides,
});
const make = (overrides: Partial<ProofreadingRequestFields> = {}, at = now) => ProofreadingRequest.receive({ id: "p1", fields: fields(overrides), sampleMediaId: null, suspectedSpam: false, now: at });

function fieldOf(run: () => unknown): Record<string, string[]> | undefined {
  try {
    run();
  } catch (error) {
    if (error instanceof WorksFieldError) return error.fieldErrors;
    throw error;
  }
  return undefined;
}

describe("ProofreadingRequest (spec 10 §3.3)", () => {
  it("arrives unread with the contact normalised and reply links", () => {
    const request = make();
    expect(request.props).toMatchObject({ status: "unread", contact: "+96599887766", contactKind: "phone", wordCount: null, deadline: null, note: null, repliedAt: null });
    expect(request.replyLinks).toEqual({ whatsapp: "https://wa.me/96599887766", call: "tel:+96599887766" });
  });

  it("checks the required fields", () => {
    expect(fieldOf(() => make({ name: " " }))).toEqual({ name: ["required"] });
    expect(fieldOf(() => make({ contact: "ab" }))).toEqual({ contact: ["too_short"] });
    expect(fieldOf(() => make({ bookTitle: "ب".repeat(201) }))).toEqual({ bookTitle: ["too_long"] });
    expect(fieldOf(() => make({ kinds: [] }))).toEqual({ kinds: ["required"] });
  });

  it("checks the word count", () => {
    expect(make({ wordCount: 60000 }).props.wordCount).toBe(60000);
    expect(fieldOf(() => make({ wordCount: 99 }))).toEqual({ wordCount: ["invalid"] });
    expect(fieldOf(() => make({ wordCount: 2_000_001 }))).toEqual({ wordCount: ["invalid"] });
  });

  it("refuses a deadline before today in Kuwait", () => {
    const late = new Date("2026-12-18T21:00:00Z"); // already the 19th in Kuwait
    expect(fieldOf(() => make({ deadline: "2026-12-18" }, late))).toEqual({ deadline: ["invalid"] });
    expect(make({ deadline: "2026-12-19" }, late).props.deadline).toBe("2026-12-19");
    expect(make({ deadline: "2026-12-18" }, new Date("2026-12-18T20:59:00Z")).props.deadline).toBe("2026-12-18");
    expect(fieldOf(() => make({ deadline: "2026-13-01" }))).toEqual({ deadline: ["invalid"] });
  });

  it("keeps an optional note up to 1,000 characters", () => {
    expect(make({ note: "  أحتاج تدقيق سريع  " }).props.note).toBe("أحتاج تدقيق سريع");
    expect(fieldOf(() => make({ note: "ن".repeat(1001) }))).toEqual({ note: ["too_long"] });
  });

  it("moves like a contact message and records replies", () => {
    const request = make();
    const later = new Date("2026-12-18T11:00:00Z");
    request.markReplied(later);
    expect(request.props).toMatchObject({ status: "read", repliedAt: later, statusChangedAt: later });
    request.markReplied(new Date("2026-12-18T12:00:00Z"));
    expect(request.props.repliedAt).toEqual(later);
    request.clearReplied();
    expect(request.props.repliedAt).toBeNull();
    request.moveTo("archived", later);
    request.moveTo("archived", later);
    expect(() => request.moveTo("unread", later)).toThrow(InvalidInboxTransitionError);
    request.markRead(later);
    expect(request.status).toBe("archived");
  });

  it("records a sample deleted by retention", () => {
    const request = ProofreadingRequest.receive({ id: "p2", fields: fields(), sampleMediaId: "m1", suspectedSpam: true, now });
    request.sampleDeleted(now);
    expect(ProofreadingRequest.restore(request.props).props).toMatchObject({ sampleMediaId: null, sampleDeletedAt: now, suspectedSpam: true });
    expect(request.id).toBe("p2");
  });
});

describe("Request retention (spec 10 §2.5)", () => {
  it("gives the cut-offs", () => {
    expect(requestCutoffs(now)).toEqual({
      archivedBefore: new Date("2025-12-18T10:00:00Z"),
      receivedBefore: new Date("2024-12-18T10:00:00Z"),
      spamBefore: new Date("2026-11-18T10:00:00Z"),
    });
    expect(sampleCutoff(now)).toEqual(new Date("2026-09-19T10:00:00Z"));
  });
});
