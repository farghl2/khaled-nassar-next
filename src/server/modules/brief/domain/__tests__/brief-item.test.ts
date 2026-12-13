import { describe, expect, it } from "vitest";
import { BriefItem } from "../brief-item";

const item = (input: Partial<Parameters<typeof BriefItem.create>[0]> = {}) =>
  BriefItem.create({ position: 1, whatHappened: "Council passed the law", whyItMatters: "It changes licences", ...input });

describe("BriefItem (spec 06 §3.1)", () => {
  it("trims text, keeps the article link and turns an empty take into null", () => {
    const created = item({ whatHappened: "  Council passed the law ", myTake: "   ", articleId: "a-1" });
    expect(created.props).toEqual({ position: 1, articleId: "a-1", whatHappened: "Council passed the law", whyItMatters: "It changes licences", myTake: null });
    expect(item({ myTake: " Good " }).props.myTake).toBe("Good");
    expect(item().props.articleId).toBeNull();
  });

  it("accepts text at the limits and refuses one character more, naming the item's field", () => {
    expect(item({ whatHappened: "a".repeat(200), whyItMatters: "b".repeat(300), myTake: "c".repeat(300) }).props.myTake).toHaveLength(300);
    expect(() => item({ position: 2, whatHappened: "a".repeat(201) })).toThrow(expect.objectContaining({ fieldErrors: { "items.1.whatHappened": ["length"] } }));
    expect(() => item({ whyItMatters: "b".repeat(301) })).toThrow(expect.objectContaining({ fieldErrors: { "items.0.whyItMatters": ["length"] } }));
    expect(() => item({ myTake: "c".repeat(301) })).toThrow(expect.objectContaining({ fieldErrors: { "items.0.myTake": ["length"] } }));
    expect(() => item({ whatHappened: "  " })).toThrow(expect.objectContaining({ fieldErrors: { "items.0.whatHappened": ["required"] } }));
    expect(() => item({ whyItMatters: "" })).toThrow(expect.objectContaining({ fieldErrors: { "items.0.whyItMatters": ["required"] } }));
  });

  it("keeps positions from 1 to 5", () => {
    expect(() => item({ position: 0 })).toThrow();
    expect(() => item({ position: 6 })).toThrow();
  });
});
